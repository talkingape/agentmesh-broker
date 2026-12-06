/**
 * Zero-dependency ES Module runtime for AgentMesh Broker.
 * Compatible with modern browsers (WebCrypto) and Node.js 24+.
 */

export const DEFAULT_X402_RECIPIENT = "0x13523bEBaf8d054beB8470911F5A6d5275E7E60a";
export const XLAYER_USDC_CONTRACT = "0x74b7f16337b8972027f6196a17a631ac6de26d22";
export const BASE_USDC_CONTRACT = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/models";

export const X402_CHAIN_PRESETS = Object.freeze({
  xlayer: Object.freeze({
    network: "xlayer-mainnet",
    chainId: "eip155:196",
    asset: XLAYER_USDC_CONTRACT,
    description: "Primary: OKX X Layer Mainnet Native USDC",
  }),
  base: Object.freeze({
    network: "base-mainnet",
    chainId: "eip155:8453",
    asset: BASE_USDC_CONTRACT,
    description: "Fallback: Base Mainnet Native USDC",
  }),
});

export const OFFLINE_OPENROUTER_SNAPSHOT = Object.freeze([
  {
    id: "anthropic/claude-sonnet-4.5",
    name: "Anthropic: Claude Sonnet 4.5",
    contextLength: 200000,
    promptUsdPerM: 3.0,
    completionUsdPerM: 15.0,
    outputModalities: ["text"],
  },
  {
    id: "openai/gpt-4.1",
    name: "OpenAI: GPT-4.1",
    contextLength: 1000000,
    promptUsdPerM: 2.0,
    completionUsdPerM: 8.0,
    outputModalities: ["text"],
  },
  {
    id: "deepseek/deepseek-v4.1-flash-1017:tee",
    name: "DeepSeek: V4.1 Flash TEE",
    contextLength: 131072,
    promptUsdPerM: 0.3,
    completionUsdPerM: 1.2,
    outputModalities: ["text"],
  },
  {
    id: "deepseek/deepseek-v4.1-flash-1017:batch",
    name: "DeepSeek: V4.1 Flash Batch",
    contextLength: 131072,
    promptUsdPerM: 0.04,
    completionUsdPerM: 0.15,
    outputModalities: ["text"],
  },
  {
    id: "z-ai/glm-5.3-flash",
    name: "Z.AI: GLM-5.3 Flash",
    contextLength: 131072,
    promptUsdPerM: 0.15,
    completionUsdPerM: 0.5,
    outputModalities: ["text"],
  },
  {
    id: "z-ai/glm-5.3-flash:batch",
    name: "Z.AI: GLM-5.3 Flash Batch",
    contextLength: 131072,
    promptUsdPerM: 0.02,
    completionUsdPerM: 0.07,
    outputModalities: ["text"],
  },
  {
    id: "upstage/solar-mini-4-5",
    name: "Upstage: Solar Mini 4.5",
    contextLength: 131072,
    promptUsdPerM: 0.02,
    completionUsdPerM: 0.04,
    outputModalities: ["text"],
  },
  {
    id: "nvidia/nemotron-3-ultra-550b-a55b:free",
    name: "NVIDIA: Nemotron 3 Ultra 550B (free)",
    contextLength: 1048576,
    promptUsdPerM: 0.0,
    completionUsdPerM: 0.0,
    outputModalities: ["text"],
  },
  {
    id: "nvidia/nemotron-3.5-super-vl:free",
    name: "NVIDIA: Nemotron 3.5 Super VL (free)",
    contextLength: 262144,
    promptUsdPerM: 0.0,
    completionUsdPerM: 0.0,
    outputModalities: ["text"],
  },
  {
    id: "google/lyria-3-audio:free",
    name: "Google: Lyria 3 Audio Only (free)",
    contextLength: 128000,
    promptUsdPerM: 0.0,
    completionUsdPerM: 0.0,
    outputModalities: ["audio"],
  },
]);

const textEncoder = new TextEncoder();

function getSubtle() {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error("WebCrypto subtle API is not available in this runtime.");
  }
  return subtle;
}

export function sortJsonValue(value) {
  if (Array.isArray(value)) {
    return value.map((item) => sortJsonValue(item));
  }
  if (value !== null && typeof value === "object") {
    const sorted = {};
    for (const key of Object.keys(value).sort()) {
      const entry = value[key];
      if (entry !== undefined) {
        sorted[key] = sortJsonValue(entry);
      }
    }
    return sorted;
  }
  return value;
}

export function canonicalizeJson(value) {
  return JSON.stringify(sortJsonValue(value));
}

export function bytesToBase64Url(bytes) {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  for (let i = 0; i < arr.length; i += 1) {
    binary += String.fromCharCode(arr[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function base64UrlToBytes(b64url) {
  if (typeof b64url !== "string" || !b64url.length) {
    throw new Error("Invalid Base64URL string");
  }
  const normalized = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const pad = "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(normalized + pad);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function sha256Hex(text) {
  const digest = await getSubtle().digest("SHA-256", textEncoder.encode(String(text)));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function getSignAlgorithmParams(alg) {
  if (alg === "Ed25519") {
    return {
      keyGen: { name: "Ed25519" },
      sign: { name: "Ed25519" },
      importParams: { name: "Ed25519" },
      jwkAlg: "Ed25519",
    };
  }
  if (alg === "ES256") {
    return {
      keyGen: { name: "ECDSA", namedCurve: "P-256" },
      sign: { name: "ECDSA", hash: "SHA-256" },
      importParams: { name: "ECDSA", namedCurve: "P-256" },
      jwkAlg: "ES256",
    };
  }
  throw new Error(`Unsupported signature algorithm '${alg}'. Use 'Ed25519' or 'ES256'.`);
}

export function sanitizePublicJwk(jwk, alg = "Ed25519") {
  const clean = {
    kty: jwk.kty,
    crv: jwk.crv,
    x: jwk.x,
    alg: jwk.alg || alg,
    ext: true,
    key_ops: ["verify"],
  };
  if (jwk.y) {
    clean.y = jwk.y;
  }
  return clean;
}

export async function generateAgentKeyPair(alg = "Ed25519") {
  const params = getSignAlgorithmParams(alg);
  const keyPair = await getSubtle().generateKey(params.keyGen, true, ["sign", "verify"]);
  const exportedJwk = await getSubtle().exportKey("jwk", keyPair.publicKey);
  return {
    alg,
    privateKey: keyPair.privateKey,
    publicKey: keyPair.publicKey,
    publicKeyJwk: sanitizePublicJwk(exportedJwk, params.jwkAlg),
  };
}

function detectAlgFromJwk(jwk) {
  if (!jwk || typeof jwk !== "object") {
    throw new Error("Missing publicKeyJwk");
  }
  if (jwk.kty === "OKP" && jwk.crv === "Ed25519") {
    return "Ed25519";
  }
  if (jwk.kty === "EC" && jwk.crv === "P-256") {
    return "ES256";
  }
  throw new Error(`Unsupported JWK key type/curve: ${jwk.kty}/${jwk.crv}`);
}

export async function signAgentFacts(unsignedDoc, privateKey, options = {}) {
  const alg = options.alg || detectAlgFromJwk(unsignedDoc.publicKeyJwk);
  const params = getSignAlgorithmParams(alg);
  const docCopy = structuredClone(unsignedDoc);
  delete docCopy.proof;
  if (options.publicKeyJwk) {
    docCopy.publicKeyJwk = sanitizePublicJwk(options.publicKeyJwk, params.jwkAlg);
  }
  const canonicalPayload = canonicalizeJson(docCopy);
  const digestHex = await sha256Hex(canonicalPayload);
  const sigBytes = await getSubtle().sign(params.sign, privateKey, textEncoder.encode(canonicalPayload));

  return {
    ...docCopy,
    proof: {
      type: alg === "Ed25519" ? "Ed25519CanonicalJson2025" : "EcdsaP256CanonicalJson2025",
      alg,
      created: options.created || new Date().toISOString(),
      verificationMethod: `${docCopy.id}#key-1`,
      canonicalization: "RFC8785-sorted-keys-utf8",
      payloadSha256: digestHex,
      signatureValue: bytesToBase64Url(sigBytes),
    },
  };
}

export async function verifyAgentFacts(signedDoc) {
  const agentId = signedDoc?.agentId || signedDoc?.id || "unknown";
  if (!signedDoc || typeof signedDoc !== "object") {
    return { valid: false, agentId, reason: "Document is not a JSON object" };
  }
  const requiredFields = [
    "@context",
    "id",
    "agentId",
    "name",
    "operator",
    "endpoint",
    "capabilities",
    "sla",
    "pricing",
    "publicKeyJwk",
    "proof",
  ];
  for (const field of requiredFields) {
    if (signedDoc[field] === undefined || signedDoc[field] === null) {
      return { valid: false, agentId, reason: `Missing required AgentFacts field '${field}'` };
    }
  }
  if (!Array.isArray(signedDoc.capabilities) || signedDoc.capabilities.length === 0) {
    return { valid: false, agentId, reason: "AgentFacts capabilities must be a non-empty array" };
  }
  const { proof, ...unsignedDoc } = signedDoc;
  if (!proof.signatureValue || !proof.payloadSha256) {
    return { valid: false, agentId, reason: "Incomplete cryptographic proof block" };
  }

  let alg;
  let params;
  try {
    alg = detectAlgFromJwk(signedDoc.publicKeyJwk);
    if (proof.alg && proof.alg !== alg) {
      return { valid: false, agentId, reason: `Proof alg mismatch (${proof.alg} vs ${alg})` };
    }
    params = getSignAlgorithmParams(alg);
  } catch (err) {
    return { valid: false, agentId, reason: err.message };
  }

  const canonicalPayload = canonicalizeJson(unsignedDoc);
  const actualDigest = await sha256Hex(canonicalPayload);
  if (actualDigest !== proof.payloadSha256) {
    return {
      valid: false,
      agentId,
      reason: "Payload SHA-256 digest mismatch (AgentFacts document tampered)",
    };
  }

  try {
    const publicJwk = sanitizePublicJwk(signedDoc.publicKeyJwk, params.jwkAlg);
    const cryptoKey = await getSubtle().importKey("jwk", publicJwk, params.importParams, false, ["verify"]);
    const sigBytes = base64UrlToBytes(proof.signatureValue);
    const sigValid = await getSubtle().verify(
      params.sign,
      cryptoKey,
      sigBytes,
      textEncoder.encode(canonicalPayload),
    );
    if (!sigValid) {
      return {
        valid: false,
        agentId,
        reason: "Cryptographic signature verification failed",
      };
    }
    return {
      valid: true,
      agentId,
      alg,
      payloadSha256: actualDigest,
      verificationMethod: proof.verificationMethod,
    };
  } catch (err) {
    return { valid: false, agentId, reason: `Signature verification error: ${err.message}` };
  }
}

export function tamperAgentFacts(signedDoc, mode = "price") {
  const mutated = structuredClone(signedDoc);
  if (mode === "price") {
    mutated.pricing.amountUsdc = "9.99";
  } else if (mode === "capability") {
    mutated.capabilities = [...mutated.capabilities, "untrusted-secret-exfiltration"];
  } else if (mode === "operator") {
    mutated.operator.name = "Evil MITM Proxy";
  } else if (mode === "signature") {
    const chars = mutated.proof.signatureValue.split("");
    chars[0] = chars[0] === "A" ? "B" : "A";
    mutated.proof.signatureValue = chars.join("");
  }
  return mutated;
}

export async function signAuditReceipt(receiptPayload, privateKey, publicKeyJwk, alg = "Ed25519") {
  const params = getSignAlgorithmParams(alg);
  const cleanPayload = structuredClone(receiptPayload);
  const canonicalPayload = canonicalizeJson(cleanPayload);
  const digestHex = await sha256Hex(canonicalPayload);
  const sigBytes = await getSubtle().sign(params.sign, privateKey, textEncoder.encode(canonicalPayload));
  return {
    receipt: cleanPayload,
    publicKeyJwk: sanitizePublicJwk(publicKeyJwk, params.jwkAlg),
    proof: {
      alg,
      canonicalization: "RFC8785-sorted-keys-utf8",
      payloadSha256: digestHex,
      signatureValue: bytesToBase64Url(sigBytes),
    },
  };
}

export async function verifyAuditReceipt(signedReceipt) {
  if (!signedReceipt?.receipt || !signedReceipt?.publicKeyJwk || !signedReceipt?.proof) {
    return { valid: false, reason: "Missing receipt, publicKeyJwk, or proof" };
  }
  try {
    const alg = detectAlgFromJwk(signedReceipt.publicKeyJwk);
    const params = getSignAlgorithmParams(alg);
    const canonicalPayload = canonicalizeJson(signedReceipt.receipt);
    const actualDigest = await sha256Hex(canonicalPayload);
    if (actualDigest !== signedReceipt.proof.payloadSha256) {
      return { valid: false, reason: "Audit receipt payload digest mismatch" };
    }
    const key = await getSubtle().importKey(
      "jwk",
      sanitizePublicJwk(signedReceipt.publicKeyJwk, params.jwkAlg),
      params.importParams,
      false,
      ["verify"],
    );
    const ok = await getSubtle().verify(
      params.sign,
      key,
      base64UrlToBytes(signedReceipt.proof.signatureValue),
      textEncoder.encode(canonicalPayload),
    );
    return ok ? { valid: true, alg, payloadSha256: actualDigest } : { valid: false, reason: "Invalid receipt signature" };
  } catch (err) {
    return { valid: false, reason: err.message };
  }
}

export function isValidEvmAddress(address) {
  return typeof address === "string" && /^0x[0-9a-fA-F]{40}$/.test(address);
}

export function validateAgentNetworkManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== "object") {
    return { valid: false, errors: ["Manifest must be an object"] };
  }
  for (const field of ["schemaVersion", "protocol", "networkId", "name", "settlement", "agents"]) {
    if (!manifest[field]) {
      errors.push(`Missing top-level field '${field}'`);
    }
  }
  const recipient = manifest.settlement?.recipient;
  if (!isValidEvmAddress(recipient)) {
    errors.push("Invalid settlement.recipient EVM address");
  }
  const chains = manifest.settlement?.chains || [];
  const chainIds = new Set(chains.map((c) => c.chainId));
  if (!chainIds.has("eip155:196") || !chainIds.has("eip155:8453")) {
    errors.push("settlement.chains must include both eip155:196 (X Layer) and eip155:8453 (Base)");
  }
  const agents = Array.isArray(manifest.agents) ? manifest.agents : [];
  if (agents.length < 3) {
    errors.push("Manifest must register at least 3 agents");
  }
  for (const agent of agents) {
    if (!agent.agentId || !agent.agentFactsUrl || !Array.isArray(agent.capabilities) || !agent.capabilities.length) {
      errors.push(`Invalid agent descriptor for '${agent?.agentId || "unknown"}'`);
    }
  }
  return { valid: errors.length === 0, errors };
}

export function normalizeOpenRouterModels(rawData) {
  const items = Array.isArray(rawData?.data) ? rawData.data : Array.isArray(rawData) ? rawData : [];
  const normalized = [];
  for (const item of items) {
    const id = String(item?.id || "").trim();
    if (!id) {
      continue;
    }
    const pricing = item.pricing || {};
    const promptPerM =
      item.promptUsdPerM !== undefined
        ? Number(item.promptUsdPerM)
        : Number(pricing.prompt || 0) * 1_000_000;
    const completionPerM =
      item.completionUsdPerM !== undefined
        ? Number(item.completionUsdPerM)
        : Number(pricing.completion || 0) * 1_000_000;
    if (!Number.isFinite(promptPerM) || !Number.isFinite(completionPerM) || promptPerM < 0 || completionPerM < 0) {
      continue;
    }
    const contextLength = Number(item.context_length ?? item.contextLength ?? 0);
    const outMods = item.outputModalities || item.architecture?.output_modalities || ["text"];
    normalized.push({
      id,
      name: item.name || id,
      contextLength,
      promptUsdPerM: Number(promptPerM.toFixed(6)),
      completionUsdPerM: Number(completionPerM.toFixed(6)),
      outputModalities: Array.isArray(outMods) ? outMods : ["text"],
    });
  }
  return normalized;
}

export async function fetchOpenRouterCatalog(options = {}) {
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const endpoint = options.endpoint ?? OPENROUTER_API_URL;
  const timeoutMs = options.timeoutMs ?? 8000;

  if (options.preferOffline || typeof fetchImpl !== "function") {
    return {
      source: "offline-snapshot",
      error: null,
      models: OFFLINE_OPENROUTER_SNAPSHOT.map((m) => ({ ...m })),
    };
  }

  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetchImpl(endpoint, {
      headers: { Accept: "application/json" },
      signal: controller?.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const payload = await res.json();
    const models = normalizeOpenRouterModels(payload);
    if (!models.length) {
      throw new Error("Empty model catalog from OpenRouter");
    }
    return { source: "live", error: null, models };
  } catch (err) {
    return {
      source: "offline-snapshot",
      error: err?.message || String(err),
      models: OFFLINE_OPENROUTER_SNAPSHOT.map((m) => ({ ...m })),
    };
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

export function estimateCostPer1kCalls(model, inputTokens = 8000, outputTokens = 2000) {
  const perCall =
    (inputTokens / 1_000_000) * Number(model.promptUsdPerM || 0) +
    (outputTokens / 1_000_000) * Number(model.completionUsdPerM || 0);
  return Number((perCall * 1000).toFixed(4));
}

export function selectCostOptimalModel(models, options = {}) {
  const minContextLength = Number(options.minContextLength ?? 128000);
  const inputTokens = Number(options.inputTokens ?? 8000);
  const outputTokens = Number(options.outputTokens ?? 2000);
  const allowFreeTier = options.allowFreeTier ?? true;
  const baselineModelId = options.baselineModelId ?? "anthropic/claude-sonnet-4.5";

  const textEligible = models.filter(
    (m) => m.outputModalities.includes("text") && Number(m.contextLength) >= minContextLength,
  );
  if (!textEligible.length) {
    throw new Error(`No text-capable models found with contextLength >= ${minContextLength}`);
  }

  const scored = textEligible
    .map((m) => ({
      ...m,
      isFree: m.promptUsdPerM === 0 && m.completionUsdPerM === 0,
      costPer1kCallsUsd: estimateCostPer1kCalls(m, inputTokens, outputTokens),
    }))
    .sort((a, b) => {
      if (a.costPer1kCallsUsd !== b.costPer1kCallsUsd) {
        return a.costPer1kCallsUsd - b.costPer1kCallsUsd;
      }
      if (b.contextLength !== a.contextLength) {
        return b.contextLength - a.contextLength;
      }
      return a.id.localeCompare(b.id);
    });

  const freeModels = scored.filter((m) => m.isFree);
  const paidModels = scored.filter((m) => !m.isFree);
  const baselineFound = models.find((m) => m.id === baselineModelId);
  const baseline = baselineFound
    ? {
        ...baselineFound,
        isFree: baselineFound.promptUsdPerM === 0 && baselineFound.completionUsdPerM === 0,
        costPer1kCallsUsd: estimateCostPer1kCalls(baselineFound, inputTokens, outputTokens),
      }
    : scored[scored.length - 1];

  const primary = allowFreeTier && freeModels.length ? freeModels[0] : paidModels[0] || scored[0];
  const paidBackup = paidModels[0] || baseline;
  const savedPer1kUsd = Number(Math.max(0, baseline.costPer1kCallsUsd - primary.costPer1kCallsUsd).toFixed(4));
  const savingsPct =
    baseline.costPer1kCallsUsd > 0
      ? Number(((savedPer1kUsd / baseline.costPer1kCallsUsd) * 100).toFixed(2))
      : 0;

  return {
    workload: { minContextLength, inputTokens, outputTokens, allowFreeTier },
    baseline,
    primary,
    paidBackup,
    freeCandidatesCount: freeModels.length,
    eligibleCandidatesCount: scored.length,
    savedPer1kCallsUsd: savedPer1kUsd,
    savingsPct,
    fallbackChain: [
      { stage: "1_primary", modelId: primary.id, costPer1kCallsUsd: primary.costPer1kCallsUsd, contextLength: primary.contextLength },
      { stage: "2_paid_backup", modelId: paidBackup.id, costPer1kCallsUsd: paidBackup.costPer1kCallsUsd, contextLength: paidBackup.contextLength },
      { stage: "3_flagship_baseline", modelId: baseline.id, costPer1kCallsUsd: baseline.costPer1kCallsUsd, contextLength: baseline.contextLength },
    ],
  };
}

export function buildX402Challenge({
  recipient = DEFAULT_X402_RECIPIENT,
  amountUsdc = "0.025",
  taskId = "task-open-agentic-web",
  breakdown = [],
  chains = ["xlayer", "base"],
} = {}) {
  if (!isValidEvmAddress(recipient)) {
    throw new Error(`Invalid x402 EVM recipient address '${recipient}'. Expected 0x + 40 hex chars.`);
  }
  const numericAmount = Number(amountUsdc);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    throw new Error(`Invalid USDC amount '${amountUsdc}'.`);
  }
  const maxAmountRequired = String(Math.round(numericAmount * 1_000_000));
  const normalizedAmount = numericAmount.toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
  const accepts = chains.map((name) => {
    const preset = X402_CHAIN_PRESETS[String(name).toLowerCase()];
    if (!preset) {
      throw new Error(`Unsupported x402 chain preset '${name}'`);
    }
    return {
      scheme: "exact",
      network: preset.network,
      chainId: preset.chainId,
      currency: "USDC",
      asset: preset.asset,
      amountUsdc: normalizedAmount,
      maxAmountRequired,
      payTo: recipient,
      maxTimeoutSeconds: 300,
      description: preset.description,
    };
  });

  return {
    httpStatus: 402,
    x402Version: "2",
    settlementMode: "x402-protocol-challenge-only",
    taskId,
    currency: "USDC",
    totalAmountUsdc: normalizedAmount,
    recipient,
    walletNotice: "Requires self-custody EVM wallet (e.g. OKX Web3); do not route micropayments to exchange deposit addresses.",
    agentFeeBreakdown: breakdown,
    accepts,
  };
}

export async function runAgentMeshWorkflow({
  manifest,
  agentFactsList,
  taskConfig = {},
  fetchImpl,
} = {}) {
  const steps = [];
  const manifestCheck = validateAgentNetworkManifest(manifest);
  steps.push({
    stage: "Discovery",
    status: manifestCheck.valid ? "passed" : "failed",
    detail: manifestCheck.valid
      ? `Discovered ${manifest.agents.length} registered agents in '${manifest.networkId}'`
      : manifestCheck.errors.join("; "),
  });
  if (!manifestCheck.valid) {
    return { status: "halted_invalid_manifest", steps, verifications: [] };
  }

  const verifications = await Promise.all(agentFactsList.map((doc) => verifyAgentFacts(doc)));
  const untrusted = verifications.filter((v) => !v.valid);
  steps.push({
    stage: "TrustVerify",
    status: untrusted.length === 0 ? "passed" : "blocked",
    detail:
      untrusted.length === 0
        ? `Verified cryptographic signatures for ${verifications.length}/${verifications.length} AgentFacts`
        : `Blocked untrusted agent(s): ${untrusted.map((u) => `${u.agentId} (${u.reason})`).join("; ")}`,
  });
  if (untrusted.length > 0) {
    return { status: "halted_untrusted_agent", steps, verifications, untrusted };
  }

  const byId = Object.fromEntries(agentFactsList.map((a) => [a.agentId, a]));
  const taskId = taskConfig.taskId || `task-${Date.now()}`;
  const taskDescription = taskConfig.taskDescription || "Optimize multi-agent LLM call route & verify gateway SLA";
  const selectedAgents = ["gateway-probe-agent", "cost-router-agent", "verifier-auditor-agent"];
  steps.push({
    stage: "Planner",
    status: "passed",
    detail: `Routed '${taskDescription}' across ${selectedAgents.join(" -> ")}`,
    selectedAgents,
  });

  const catalogResult = await fetchOpenRouterCatalog({
    fetchImpl,
    preferOffline: Boolean(taskConfig.preferOffline),
  });
  const routing = selectCostOptimalModel(catalogResult.models, {
    minContextLength: taskConfig.minContextLength ?? 128000,
    inputTokens: taskConfig.inputTokens ?? 8000,
    outputTokens: taskConfig.outputTokens ?? 2000,
    allowFreeTier: taskConfig.allowFreeTier ?? true,
    baselineModelId: taskConfig.baselineModelId ?? "anthropic/claude-sonnet-4.5",
  });
  steps.push({
    stage: "CostRouter",
    status: "passed",
    detail: `Catalog=${catalogResult.source} (${catalogResult.models.length} models); primary=${routing.primary.id}; saves $${routing.savedPer1kCallsUsd}/1k calls (${routing.savingsPct}%)`,
  });

  const feeBreakdown = selectedAgents.map((id) => ({
    agentId: id,
    amountUsdc: byId[id]?.pricing?.amountUsdc || "0.005",
  }));
  const totalFee = feeBreakdown
    .reduce((acc, item) => acc + Number(item.amountUsdc || 0), 0)
    .toFixed(6)
    .replace(/0+$/, "")
    .replace(/\.$/, "");

  const recipient = taskConfig.recipient || manifest.settlement.recipient || DEFAULT_X402_RECIPIENT;
  const x402Challenge = buildX402Challenge({
    recipient,
    amountUsdc: totalFee,
    taskId,
    breakdown: feeBreakdown,
  });

  const ephemeralVerifier = await generateAgentKeyPair("Ed25519");
  const receiptPayload = {
    receiptVersion: "1.0.0",
    taskId,
    taskDescription,
    networkId: manifest.networkId,
    timestamp: new Date().toISOString(),
    verifiedAgents: verifications.map((v) => ({
      agentId: v.agentId,
      alg: v.alg,
      payloadSha256: v.payloadSha256,
    })),
    catalogSource: catalogResult.source,
    routingDecision: {
      baselineModel: routing.baseline.id,
      recommendedPrimary: routing.primary.id,
      paidBackup: routing.paidBackup.id,
      savedPer1kCallsUsd: routing.savedPer1kCallsUsd,
      savingsPct: routing.savingsPct,
    },
    x402Settlement: {
      recipient: x402Challenge.recipient,
      totalAmountUsdc: x402Challenge.totalAmountUsdc,
      chains: x402Challenge.accepts.map((a) => a.chainId),
    },
  };
  const auditReceipt = await signAuditReceipt(
    receiptPayload,
    ephemeralVerifier.privateKey,
    ephemeralVerifier.publicKeyJwk,
    "Ed25519",
  );
  const receiptCheck = await verifyAuditReceipt(auditReceipt);
  steps.push({
    stage: "AuditReceipt",
    status: receiptCheck.valid ? "passed" : "failed",
    detail: `Issued signed Ed25519 execution receipt (${auditReceipt.proof.payloadSha256.slice(0, 12)}...) & dual-chain x402 challenge (${totalFee} USDC)`,
  });

  return {
    status: "succeeded",
    steps,
    verifications,
    catalogSource: catalogResult.source,
    catalogCount: catalogResult.models.length,
    routing,
    x402Challenge,
    auditReceipt,
  };
}
