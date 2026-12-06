import {
  DEFAULT_X402_RECIPIENT,
  validateAgentNetworkManifest,
  verifyAgentFacts,
  tamperAgentFacts,
  runAgentMeshWorkflow,
} from "./src/agent_runtime.mjs";

const state = {
  manifest: null,
  authenticFacts: [],
  activeFacts: [],
  verifications: [],
  lastRun: null,
};

const el = (id) => document.getElementById(id);

function setBadge(node, text, variant) {
  node.textContent = text;
  node.className = `badge badge-${variant}`;
}

function downloadJson(filename, obj) {
  const blob = new Blob([JSON.stringify(obj, null, 2) + "\n"], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function renderAgentCards() {
  const container = el("agent-cards");
  container.replaceChildren();

  state.activeFacts.forEach((doc, idx) => {
    const check = state.verifications[idx];
    const isOk = Boolean(check?.valid);
    const card = document.createElement("article");
    card.className = `agent-card ${isOk ? "valid" : "invalid"}`;

    const head = document.createElement("div");
    head.className = "agent-head";
    const titleWrap = document.createElement("div");
    const title = document.createElement("div");
    title.className = "agent-title";
    title.textContent = doc.name;
    const did = document.createElement("div");
    did.className = "agent-did";
    did.textContent = `${doc.id} · pubkey=${doc.publicKeyJwk.x.slice(0, 14)}…`;
    titleWrap.append(title, did);

    const statusBadge = document.createElement("span");
    statusBadge.className = `badge ${isOk ? "badge-ok" : "badge-danger"}`;
    statusBadge.textContent = isOk ? "Ed25519 Verified" : "TAMPER DETECTED";
    head.append(titleWrap, statusBadge);

    const desc = document.createElement("div");
    desc.className = "panel-note";
    desc.textContent = isOk ? doc.description : `Blocked: ${check?.reason || "Signature invalid"}`;

    const caps = document.createElement("div");
    caps.className = "caps-list";
    for (const cap of doc.capabilities) {
      const pill = document.createElement("span");
      pill.className = "cap-pill";
      pill.textContent = cap;
      caps.appendChild(pill);
    }

    const meta1 = document.createElement("div");
    meta1.className = "kv-line";
    meta1.innerHTML = `<span>Rate: <code>${doc.pricing.amountUsdc} ${doc.pricing.currency}</code></span><span>SLA <= ${doc.sla.maxLatencyMs}ms</span>`;

    const meta2 = document.createElement("div");
    meta2.className = "kv-line";
    meta2.innerHTML = `<span>Operator: ${doc.operator.name}</span><span>Alg: <code>${doc.proof.alg}</code></span>`;

    card.append(head, desc, caps, meta1, meta2);
    container.appendChild(card);
  });
}

function renderWorkflowResult(res) {
  const stepsNode = el("pipeline-steps");
  stepsNode.replaceChildren();
  for (const step of res.steps || []) {
    const box = document.createElement("div");
    box.className = `step-box ${step.status}`;
    const name = document.createElement("div");
    name.className = "step-name";
    name.textContent = `${step.stage} · ${step.status}`;
    const detail = document.createElement("div");
    detail.className = "step-detail";
    detail.textContent = step.detail;
    box.append(name, detail);
    stepsNode.appendChild(box);
  }

  const costNode = el("cost-summary");
  const chainNode = el("fallback-chain");
  const receiptNode = el("receipt-preview");

  if (res.status !== "succeeded") {
    costNode.innerHTML = `
      <div class="metric-box"><div class="metric-label">Pipeline Status</div><div class="metric-value" style="color:var(--danger)">HALTED</div></div>
      <div class="metric-box"><div class="metric-label">Reason</div><div class="metric-value" style="font-size:13px">${res.status}</div></div>
      <div class="metric-box"><div class="metric-label">Protected Action</div><div class="metric-value" style="font-size:13px">Routing &amp; x402 Aborted</div></div>
    `;
    chainNode.replaceChildren();
    receiptNode.textContent = JSON.stringify(res, null, 2);
    return;
  }

  setBadge(
    el("badge-catalog"),
    `OpenRouter: ${res.catalogSource} (${res.catalogCount} models)`,
    res.catalogSource === "live" ? "ok" : "warn",
  );

  const { routing } = res;
  costNode.innerHTML = `
    <div class="metric-box">
      <div class="metric-label">Baseline / 1k Calls</div>
      <div class="metric-value">$${routing.baseline.costPer1kCallsUsd.toFixed(2)}</div>
    </div>
    <div class="metric-box">
      <div class="metric-label">Routed Primary / 1k</div>
      <div class="metric-value" style="color:var(--ok)">$${routing.primary.costPer1kCallsUsd.toFixed(2)}</div>
    </div>
    <div class="metric-box">
      <div class="metric-label">Net Savings / 1k</div>
      <div class="metric-value" style="color:var(--accent)">$${routing.savedPer1kCallsUsd.toFixed(2)} (${routing.savingsPct}%)</div>
    </div>
  `;

  chainNode.replaceChildren();
  for (const tier of routing.fallbackChain) {
    const row = document.createElement("div");
    row.className = "fallback-item";
    row.innerHTML = `<span><strong>${tier.stage}</strong> · <code>${tier.modelId}</code></span><span>$${tier.costPer1kCallsUsd.toFixed(4)} / 1k · ${tier.contextLength.toLocaleString()} ctx</span>`;
    chainNode.appendChild(row);
  }

  receiptNode.textContent = JSON.stringify(
    {
      x402Challenge: res.x402Challenge,
      auditReceipt: res.auditReceipt,
    },
    null,
    2,
  );
}

async function reverifyAll() {
  state.verifications = await Promise.all(state.activeFacts.map((doc) => verifyAgentFacts(doc)));
  const allValid = state.verifications.every((v) => v.valid);
  setBadge(
    el("badge-crypto"),
    allValid ? "WebCrypto Ed25519: 3/3 Verified" : "WebCrypto Ed25519: Tamper Alert!",
    allValid ? "ok" : "danger",
  );
  renderAgentCards();
}

async function executeWorkflow() {
  const preset = el("task-preset").value;
  const taskDescription =
    preset === "gateway-triage"
      ? "Multi-gateway SLA triage & log summarization"
      : preset === "batch-doc"
        ? "Long-context specification extraction"
        : "Codebase security audit & patch synthesis";

  const recipient = (el("x402-recipient").value || "").trim() || DEFAULT_X402_RECIPIENT;
  try {
    const result = await runAgentMeshWorkflow({
      manifest: state.manifest,
      agentFactsList: state.activeFacts,
      taskConfig: {
        taskDescription,
        minContextLength: Number(el("min-context").value),
        inputTokens: Number(el("input-tokens").value),
        outputTokens: Number(el("output-tokens").value),
        baselineModelId: el("baseline-model").value,
        allowFreeTier: el("allow-free-tier").checked,
        preferOffline: !el("use-live-openrouter").checked,
        recipient,
      },
    });
    state.lastRun = result;
    await reverifyAll();
    renderWorkflowResult(result);
  } catch (err) {
    el("receipt-preview").textContent = `Execution error: ${err.message}`;
  }
}

async function boot() {
  const manifestRes = await fetch("./public/.well-known/agent-network.json");
  state.manifest = await manifestRes.json();
  const mCheck = validateAgentNetworkManifest(state.manifest);
  setBadge(
    el("badge-manifest"),
    mCheck.valid
      ? `agent-network.json: Valid (${state.manifest.agents.length} agents)`
      : `agent-network.json: ${mCheck.errors[0]}`,
    mCheck.valid ? "ok" : "danger",
  );

  const factsDocs = await Promise.all(
    state.manifest.agents.map((a) => fetch(a.agentFactsUrl).then((r) => r.json())),
  );
  state.authenticFacts = factsDocs;
  state.activeFacts = structuredClone(factsDocs);

  el("task-preset").addEventListener("change", (ev) => {
    if (ev.target.value === "gateway-triage") {
      el("input-tokens").value = "16000";
      el("output-tokens").value = "4000";
    } else if (ev.target.value === "batch-doc") {
      el("input-tokens").value = "32000";
      el("output-tokens").value = "2000";
    } else {
      el("input-tokens").value = "8000";
      el("output-tokens").value = "2000";
    }
  });

  el("btn-reverify").addEventListener("click", reverifyAll);
  el("btn-run-workflow").addEventListener("click", executeWorkflow);
  el("btn-tamper").addEventListener("click", async () => {
    state.activeFacts = state.activeFacts.map((doc) =>
      doc.agentId === "cost-router-agent" ? tamperAgentFacts(doc, "price") : doc,
    );
    await executeWorkflow();
  });
  el("btn-restore").addEventListener("click", async () => {
    state.activeFacts = structuredClone(state.authenticFacts);
    await executeWorkflow();
  });
  el("btn-export-network").addEventListener("click", () => {
    if (state.manifest) {
      downloadJson("agent-network.json", state.manifest);
    }
  });
  el("btn-export-receipt").addEventListener("click", () => {
    const payload = state.lastRun || { note: "Run pipeline first" };
    downloadJson("agentmesh-x402-receipt.json", payload);
  });

  await executeWorkflow();
}

boot().catch((err) => {
  setBadge(el("badge-manifest"), `Load failed: ${err.message}`, "danger");
});
