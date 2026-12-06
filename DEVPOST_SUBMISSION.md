# Devpost Submission Guide — Open Agentic Web Challenge

- **Event URL**: `https://cognizant-agenticweb.devpost.com/`
- **Public GitHub Repository (MIT)**: `https://github.com/talkingape/agentmesh-broker`
- **Live GitHub Pages Hub**: `https://talkingape.github.io/agentmesh-broker/`
- **Live Discovery Manifest**: `https://talkingape.github.io/agentmesh-broker/.well-known/agent-network.json`
- **Prize Structure**: `$10,000` cash (`1st: $5,000`, `2nd: $3,000`, `3rd: $2,000`) — Devpost payout via **PayPal** (submit W-8BEN with matching legal name).
- **Deadline**: **2027-01-11 08:00 PT**
- **Phone / SMS Requirement**: **None** (zero SIM/OTP required for Devpost + GitHub Pages + YouTube upload).

---

## Mandatory Rules & Disqualification Redlines

1. **YouTube Video Redline**: **`<2 分钟 YouTube 演示视频必须真人原声/露脸出镜（官方明文禁止 AI 配音与 AI 虚拟人）`**. Keep total runtime strictly between `1:30` and `1:50`, speak in your own voice (screen + optional webcam PIP), and show the live static webpage running in a browser.
2. **Public Static Web Access**: Judges must be able to open your live site directly in a browser with zero login wall (GitHub Pages fulfills this at `$0` hosting cost).
3. **Open-Source License**: Keep an MIT `LICENSE` file and valid `public/.well-known/agent-network.json` + `public/agents/*.agentfacts.json` documents in the public repository.
4. **Honest Settlement Scope**: Never fake on-chain transaction hashes; clearly state that the browser generates signed `AgentFacts` audit receipts and x402 v2 payment challenge payloads (`settlementMode: "x402-protocol-challenge-only"`).

---

## `< 2:00` Human-Narrated YouTube Demo Storyboard (`1:45` Target)

| Time | On-Screen Action (Browser & Repo) | Real-Voice Script Key Points |
| --- | --- | --- |
| **0:00 – 0:20** | Open deployed GitHub Pages URL (`AgentMesh Broker`), highlight top badges (`agent-network.json: Valid`, `WebCrypto Ed25519: 3/3 Verified`). | "Hi, I'm [Name]. Agents on the open web face two blockers: trusting unknown agent capabilities and avoiding runaway LLM token costs. AgentMesh Broker solves both inside a zero-backend static site." |
| **0:20 – 0:45** | Open `./public/.well-known/agent-network.json` in a second tab, then return and scroll over the 3 verified `AgentFacts` cards (`cost-router-agent`, `gateway-probe-agent`, `verifier-auditor-agent`). | "Every agent publishes a JSON-LD AgentFacts manifest signed with WebCrypto Ed25519. On page load, the browser canonicalizes each payload and verifies its signature locally without trusting any central server." |
| **0:45 – 1:10** | Click **`Simulate MITM Tamper Attack`**. Show `cost-router-agent` turning red (`TAMPER DETECTED`) and the 5-stage pipeline immediately halting at `TrustVerify` before `Planner` or `CostRouter` runs. | "Let's test zero-trust enforcement. If an intermediary alters an agent's USDC price or capabilities by even one byte, WebCrypto rejects the digest and blocks orchestration before any routing runs." |
| **1:10 – 1:35** | Click **`Restore Authentic AgentFacts`**, switch task preset to `16k in / 4k out`, keep live OpenRouter toggle enabled, click **`Run 5-Stage AgentMesh Pipeline`**, highlight the 3-tier fallback route & `$/1k calls` savings + `Export x402 Receipt JSON`. | "Restoring authentic AgentFacts passes all 5 stages: Discovery, Trust Verify, Planner, CostRouter pulling live OpenRouter pricing for a 3-tier fallback chain, and a signed Audit Receipt with dual-chain x402 X Layer and Base USDC settlement parameters." |
| **1:35 – 1:48** | Briefly flash `node --test test/agent_runtime.test.mjs` showing `8/8 PASS` in terminal, then end on the GitHub Pages URL. | "Zero dependencies, 8 passing automated tests, and open-source MIT on GitHub Pages. Thanks for watching." |

---

## Zero-Cost Deployment Steps (Before Clicking Submit)

1. Public MIT GitHub repository: `https://github.com/talkingape/agentmesh-broker`
2. Standard MIT `LICENSE`, `.nojekyll`, `.well-known/agent-network.json`, and `public/.well-known/agent-network.json` are included on `main` `/ (root)`.
3. GitHub Pages is deployed from `main` branch `/ (root)` at `https://talkingape.github.io/agentmesh-broker/` with discovery manifests at `https://talkingape.github.io/agentmesh-broker/.well-known/agent-network.json` and `https://talkingape.github.io/agentmesh-broker/public/.well-known/agent-network.json`.
4. Record the `1:45` real-voice browser walkthrough, upload publicly to YouTube, and submit both URLs on `https://cognizant-agenticweb.devpost.com/`.
