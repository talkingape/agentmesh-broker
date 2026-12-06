import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  DEFAULT_X402_RECIPIENT,
  XLAYER_USDC_CONTRACT,
  BASE_USDC_CONTRACT,
  OFFLINE_OPENROUTER_SNAPSHOT,
  canonicalizeJson,
  generateAgentKeyPair,
  signAgentFacts,
  verifyAgentFacts,
  tamperAgentFacts,
  verifyAuditReceipt,
  validateAgentNetworkManifest,
  fetchOpenRouterCatalog,
  selectCostOptimalModel,
  buildX402Challenge,
  runAgentMeshWorkflow,
} from "../src/agent_runtime.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function loadStaticBundle() {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, "public/.well-known/agent-network.json"), "utf-8"),
  );
  const agentFactsList = manifest.agents.map((entry) => {
    const rel = entry.agentFactsUrl.replace(/^\.\//, "");
    return JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf-8"));
  });
  return { manifest, agentFactsList };
}

test("1. Static .well-known/agent-network.json matches schema & dual-chain x402 settlement", () => {
  const { manifest } = loadStaticBundle();
  const check = validateAgentNetworkManifest(manifest);
  assert.equal(check.valid, true, check.errors.join("; "));
  assert.equal(manifest.agents.length, 3);
  assert.equal(manifest.settlement.recipient, DEFAULT_X402_RECIPIENT);
  assert.deepEqual(
    manifest.settlement.chains.map((c) => c.chainId),
    ["eip155:196", "eip155:8453"],
  );
});

test("2. All 3 static AgentFacts files pass real WebCrypto Ed25519 signature verification", async () => {
  const { agentFactsList } = loadStaticBundle();
  assert.equal(agentFactsList.length, 3);
  for (const doc of agentFactsList) {
    assert.equal(doc.publicKeyJwk.d, undefined, "Private key material must never exist in static files");
    const res = await verifyAgentFacts(doc);
    assert.equal(res.valid, true, `Failed verification for ${doc.agentId}: ${res.reason}`);
    assert.equal(res.alg, "Ed25519");
  }
});

test("3. MITM tamper mutations (price, capability, operator, signature) fail verification", async () => {
  const { agentFactsList } = loadStaticBundle();
  const sample = agentFactsList[0];
  for (const mode of ["price", "capability", "operator", "signature"]) {
    const mutated = tamperAgentFacts(sample, mode);
    const res = await verifyAgentFacts(mutated);
    assert.equal(res.valid, false, `Tamper mode '${mode}' should have been rejected`);
  }
});

test("4. Canonical JSON ordering & dynamic sign/verify round-trip works for Ed25519 and ES256", async () => {
  const a = canonicalizeJson({ z: 1, a: { d: 4, c: 3 } });
  const b = canonicalizeJson({ a: { c: 3, d: 4 }, z: 1 });
  assert.equal(a, b);

  for (const alg of ["Ed25519", "ES256"]) {
    const kp = await generateAgentKeyPair(alg);
    const doc = {
      "@context": ["https://projectnanda.org/contexts/agentfacts/v1"],
      id: `urn:nanda:agent:test-${alg.toLowerCase()}`,
      agentId: `test-${alg.toLowerCase()}`,
      name: `Test ${alg}`,
      operator: { name: "Miner QA" },
      endpoint: { protocol: "browser", url: "./test" },
      capabilities: ["verify-test"],
      sla: { maxLatencyMs: 100 },
      pricing: { currency: "USDC", amountUsdc: "0.01" },
      publicKeyJwk: kp.publicKeyJwk,
    };
    const signed = await signAgentFacts(doc, kp.privateKey, { alg });
    const ok = await verifyAgentFacts(signed);
    assert.equal(ok.valid, true);
    assert.equal(ok.alg, alg);
  }
});

test("5. Full 5-stage AgentMesh workflow executes & emits verifiable Ed25519 audit receipt", async () => {
  const { manifest, agentFactsList } = loadStaticBundle();
  const result = await runAgentMeshWorkflow({
    manifest,
    agentFactsList,
    taskConfig: {
      taskId: "test-workflow-01",
      taskDescription: "Audit repo and optimize 8k/2k LLM budget",
      preferOffline: true,
      inputTokens: 8000,
      outputTokens: 2000,
      minContextLength: 128000,
      allowFreeTier: true,
      baselineModelId: "anthropic/claude-sonnet-4.5",
    },
  });

  assert.equal(result.status, "succeeded");
  assert.deepEqual(
    result.steps.map((s) => s.stage),
    ["Discovery", "TrustVerify", "Planner", "CostRouter", "AuditReceipt"],
  );
  assert.ok(result.steps.every((s) => s.status === "passed"));
  assert.equal(result.catalogSource, "offline-snapshot");
  assert.equal(result.routing.primary.costPer1kCallsUsd, 0);
  assert.ok(result.routing.savedPer1kCallsUsd > 50);

  const receiptCheck = await verifyAuditReceipt(result.auditReceipt);
  assert.equal(receiptCheck.valid, true, receiptCheck.reason);
});

test("6. Workflow immediately halts at TrustVerify when an AgentFacts node is tampered", async () => {
  const { manifest, agentFactsList } = loadStaticBundle();
  const tamperedList = agentFactsList.map((doc) =>
    doc.agentId === "cost-router-agent" ? tamperAgentFacts(doc, "price") : doc,
  );

  const result = await runAgentMeshWorkflow({
    manifest,
    agentFactsList: tamperedList,
    taskConfig: { preferOffline: true },
  });

  assert.equal(result.status, "halted_untrusted_agent");
  assert.deepEqual(
    result.steps.map((s) => [s.stage, s.status]),
    [
      ["Discovery", "passed"],
      ["TrustVerify", "blocked"],
    ],
  );
  assert.equal(result.untrusted[0].agentId, "cost-router-agent");
  assert.equal(result.routing, undefined);
});

test("7. OpenRouter catalog filter & cost-optimal fallback chain excludes audio-only models and falls back offline on network error", async () => {
  const offlineCatalog = await fetchOpenRouterCatalog({
    fetchImpl: async () => {
      throw new Error("Simulated offline browser state");
    },
  });
  assert.equal(offlineCatalog.source, "offline-snapshot");
  assert.equal(offlineCatalog.models.length, OFFLINE_OPENROUTER_SNAPSHOT.length);

  const route = selectCostOptimalModel(offlineCatalog.models, {
    minContextLength: 128000,
    inputTokens: 8000,
    outputTokens: 2000,
    allowFreeTier: true,
    baselineModelId: "anthropic/claude-sonnet-4.5",
  });
  assert.notEqual(route.primary.id, "google/lyria-3-audio:free");
  assert.equal(route.fallbackChain.length, 3);
  assert.equal(route.fallbackChain[0].stage, "1_primary");
  assert.equal(route.fallbackChain[1].stage, "2_paid_backup");
  assert.equal(route.fallbackChain[2].stage, "3_flagship_baseline");
  assert.ok(route.fallbackChain[1].costPer1kCallsUsd > 0);
  assert.ok(route.fallbackChain[2].costPer1kCallsUsd > route.fallbackChain[1].costPer1kCallsUsd);
});

test("8. Dual-chain x402 challenge emits X Layer + Base native USDC contracts and rejects bad EVM addresses", () => {
  const challenge = buildX402Challenge({
    recipient: DEFAULT_X402_RECIPIENT,
    amountUsdc: "0.025",
    taskId: "x402-unit-check",
  });
  assert.equal(challenge.httpStatus, 402);
  assert.equal(challenge.settlementMode, "x402-protocol-challenge-only");
  assert.equal(challenge.accepts.length, 2);
  assert.equal(challenge.accepts[0].chainId, "eip155:196");
  assert.equal(challenge.accepts[0].asset, XLAYER_USDC_CONTRACT);
  assert.equal(challenge.accepts[0].maxAmountRequired, "25000");
  assert.equal(challenge.accepts[0].payTo, DEFAULT_X402_RECIPIENT);
  assert.equal(challenge.accepts[1].chainId, "eip155:8453");
  assert.equal(challenge.accepts[1].asset, BASE_USDC_CONTRACT);
  assert.equal(challenge.accepts[1].maxAmountRequired, "25000");

  assert.throws(() => buildX402Challenge({ recipient: "0xinvalid", amountUsdc: "0.01" }), /Invalid x402 EVM/);
});
