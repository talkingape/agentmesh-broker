# AgentMesh Broker — Cost-Aware Open Agentic Web Hub

> **Target Hackathon**: [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/) (Cognizant × MIT Media Lab NANDA × Mozilla Otari)  
> **Prize Pool**: `$10,000` USD cash (`$5,000` 1st / `$3,000` 2nd / `$2,000` 3rd) · **Deadline**: `2027-01-11 08:00 PT`  
> **Deployment Model**: 100% static browser-first SPA + WebCrypto Ed25519 + zero backend costs (GitHub Pages ready)  
> **Live Web Hub (GitHub Pages)**: [https://talkingape.github.io/agentmesh-broker/](https://talkingape.github.io/agentmesh-broker/) · **Discovery Manifest**: [`.well-known/agent-network.json`](https://talkingape.github.io/agentmesh-broker/.well-known/agent-network.json)  
> **Public MIT Repository**: [https://github.com/talkingape/agentmesh-broker](https://github.com/talkingape/agentmesh-broker)

## What It Does

`AgentMesh Broker` turns cost-aware multi-agent LLM orchestration into an open, cryptographically verifiable web hub:

1. **Standardized Discovery (`public/.well-known/agent-network.json`)**: Publishes a machine-readable registry describing three interoperable agents (`cost-router-agent`, `gateway-probe-agent`, `verifier-auditor-agent`), their capabilities, SLAs, public key thumbprints, and x402 settlement metadata.
2. **Real Ed25519 `AgentFacts` Trust Verification (`public/agents/*.agentfacts.json`)**: Every agent card carries a canonical JSON-LD payload signed with WebCrypto `Ed25519`. Any tampering with pricing, capabilities, or operator metadata immediately fails cryptographic verification and halts the workflow before execution.
3. **Live Cost-Optimal Multi-Agent Routing (`src/agent_runtime.mjs`)**: Connects directly from the browser to OpenRouter's public `/api/v1/models` pricing endpoint (with an automatic offline snapshot fallback), filters text-capable high-context models (`>=128k` / `>=256k`), and synthesizes a 3-tier fallback route (`free -> low-cost paid backup -> flagship baseline`).
4. **Dual-Chain x402 Protocol Challenge & Audit Receipt**: Generates signed `Ed25519` execution receipts paired with x402 v2 settlement challenges for **X Layer Mainnet (`eip155:196`)** and **Base Mainnet (`eip155:8453`)** native USDC (`settlementMode: "x402-protocol-challenge-only"` — no private keys or fake transfers in browser).

## Critical Video & Submission Rule Redline

> ⚠️ **CRITICAL RULE**: **`<2 分钟 YouTube 演示视频必须真人原声/露脸出镜（官方明文禁止 AI 配音与 AI 虚拟人）`**
>
> - Strictly **under 2 minutes** (`< 2:00`).
> - Must be **publicly listed on YouTube** and embedded in the Devpost submission form.
> - Must show the live web application running in a real web browser, narrated by a real human entrant (no AI TTS voiceovers, no AI avatars).

## Local Run & Automated Verification

Zero `npm install` needed (`package.json` has zero runtime or dev dependencies). Requires **Node.js 24+** (for `--test` and WebCrypto `Ed25519`).

```bash
# 1. Run all unit & integration tests (Node 24+)
node --test test/agent_runtime.test.mjs

# 2. Preview locally via static HTTP server (required for relative ./public fetch)
python3 -m http.server 8088
# Open http://localhost:8088/ in your browser
```

## Zero-Cost GitHub Pages Deployment

1. Hosted as a public MIT-licensed GitHub repository at [https://github.com/talkingape/agentmesh-broker](https://github.com/talkingape/agentmesh-broker) (preserving `.nojekyll` at root so `.well-known/` is served properly).
2. Deployed via **Settings -> Pages -> Build and deployment -> Deploy from a branch (`main`, `/ (root)`)**.
3. Live Open Agentic Web Hub URL: `https://talkingape.github.io/agentmesh-broker/`, with discovery manifests served at `https://talkingape.github.io/agentmesh-broker/.well-known/agent-network.json` and `https://talkingape.github.io/agentmesh-broker/public/.well-known/agent-network.json`.
4. See [DEVPOST_SUBMISSION.md](./DEVPOST_SUBMISSION.md) for the `<2:00` human-voice demo storyboard and submission copy.
