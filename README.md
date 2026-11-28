# AvaShield — Parametric Climate Micro-Insurance on Avalanche

**Climate Protection. Automated. Transparent. Instant.**

AvaShield is a full-stack decentralized parametric climate micro-insurance platform built on **Avalanche Fuji C-Chain**, uniting an OpenZeppelin-hardened solvency pool (`AvaShieldV2`), non-transferable ERC-721 protection certificates (`AvaShieldCertificate`), an EIP-191 backend oracle attestation service (`/api/oracle-attest`), and real-time Open-Meteo meteorological intelligence.

> **Evaluation Transparency Notice:** All live smart contract logic, oracle validation, client flows, and security fixes below are verified against the repository and **Avalanche Fuji Testnet (43113)**. Future decentralization upgrades (Chainlink DON, USDC vaults, Redis rate limits, multisig governance) are explicitly tagged as **Roadmap**. Security verification reflects an **internal engineering audit**—no external third-party audit has been performed.

---

## Live Deployed Contracts (Avalanche Fuji Testnet)

<!-- DEPLOYED_CONTRACT_START -->
## Deployed Contracts (Avalanche Fuji Testnet)

- **AvaShieldV2 Risk Pool:** `0xe0096a1E8d1527D5031B6C156974C4BC337d8351` ([Snowtrace](https://testnet.snowtrace.io/address/0xe0096a1E8d1527D5031B6C156974C4BC337d8351))
- **AvaShieldCertificate (ERC-721 NFT):** `0x30Ed30514aDd393e134129D2B8D685D6A491bA4D` ([Snowtrace](https://testnet.snowtrace.io/address/0x30Ed30514aDd393e134129D2B8D685D6A491bA4D))
- **Authorized Oracle Signer (`ORACLE_ROLE`):** `0x788E54a6669E0c5341c4d825dE3336efd740a79F`
- **Legacy V1 Reference (`AvaShield.sol`, Deprecated):** `0x5626838154fC39F182FE8B5C4346944F7312d41D` (archived — unused in production)
<!-- DEPLOYED_CONTRACT_END -->

---

## Why AvaShield? Problem, Parametric Model & Blockchain Value

1. **The Protection Gap:** Vulnerable farmers and outdoor workers face immediate livelihood shocks from >40°C heatwaves and flash floods, yet traditional indemnity insurance takes **60–180 days**, charges high physical-adjuster overhead, and hides reserve adequacy behind opaque balance sheets.
2. **Why Parametric Triggers:** Settlements trigger solely on objective meteorological indices (`Heat >= 35°C` or `Rainfall >= 30mm`), removing subjective damage claims and enabling rapid payouts.
3. **Why Blockchain & Avalanche:** `AvaShieldV2` locks **100% of covered payouts** in public smart contract reserves (`totalReservedLiability`) before policy issuance, executes deterministic owner-only payouts with <2s Avalanche finality, and eliminates manual insurer denial.

---

## Architecture & User Journey Diagrams

### Platform Architecture
```mermaid
flowchart LR
  UI["React 19 + Vite UI<br/>(Home · Climate Intel · Protect Yourself · Dashboard · Risk Pool · Transparency · Judge Guide)"]
  MM["MetaMask / Core<br/>(EIP-6963 · Fuji 43113)"]
  OM["Open-Meteo API<br/>(UTC Telemetry & Forecasts)"]
  API["Backend Oracle & Pin API<br/>(/api/oracle-attest · /api/pin-metadata)<br/>16KB Limit · Rate Limit · EIP-191 Caller Auth"]
  V2["AvaShieldV2 Pool<br/>(2.5x/4.0x Tiers · 80%/90% Caps · ECDSA)"]
  NFT["AvaShieldCertificate ERC-721<br/>(Soulbound Policy & Claim Receipt NFTs)"]

  UI --> OM
  UI --> MM
  MM --> V2
  MM -->|Caller Sig| API
  API -->|Check Policy & Replay| V2
  API -->|Verify UTC Reading| OM
  V2 --> NFT
```

### Policyholder Lifecycle
```mermaid
flowchart LR
  S1["1. Climate Monitoring<br/>Inspect Open-Meteo UTC<br/>observations or live GPS"] --> S2["2. Buy Policy & Policy NFT<br/>Lock AVAX premium -> reserve 2.5x/4.0x<br/>Mint Soulbound Policy NFT"]
  S2 --> S3["3. Backend Oracle Verify<br/>Holder signs auth challenge -> Oracle verifies<br/>active policy, site coords & UTC breach"] --> S4["4. Payout & Receipt NFT<br/>claimWithAttestation sends AVAX<br/>Mint Claim Receipt ERC-721"]
```

For deep contract specs, actuarial equations, oracle/NFT internals, 2-minute pitch, 5-minute judge script, business model, and competitive analysis, see **[docs/JUDGING_AND_ARCHITECTURE.md](./docs/JUDGING_AND_ARCHITECTURE.md)**.

---

## Core Technical Design

| Layer | Implementation Details |
| :--- | :--- |
| **Smart Contracts** (`contracts/AvaShieldV2.sol`, `AvaShieldCertificate.sol`) | Solidity `^0.8.20` + OpenZeppelin `5.0.2` (`AccessControl`, `Pausable`, `ReentrancyGuard`, `ECDSA`, `ERC721`). Enforces floors (`35°C` heat / `30mm` rain), tiered cover (`2.5x` moderate, `4.0x` tail at `>=40°C` / `>=50mm`), `80%` single-policy exposure cap, `90%` pool utilization cap, `msg.sender == policy.holder` claims, expiry release, and on-chain `_isSafeText` SVG/JSON sanitization. |
| **Backend Oracle & Security** (`lib/oracleService.mjs`, `lib/apiSecurity.mjs`, `api/oracle-attest.js`) | Enforces `16KB` payload caps (`413`), sliding-window IP rate limits (`429`), EIP-191 caller signature verification matching `policy.holder` (`401`), coordinate drift check (`<= 0.5°`), UTC freshness (`<= 3600s`), strict `ORACLE_PRIVATE_KEY` isolation, and fail-closed `ALLOW_TEST_SIMULATION === "true"` control (`isSimulated` stamped on-chain). |
| **Soulbound ERC-721 Ecosystem** (`contracts/AvaShieldCertificate.sol`, `api/pin-metadata.js`) | Non-transferable Policy Certificate & Claim Receipt NFTs (blocks transfer/approval), non-bypass claim invariant, zero PII Base64 SVG+JSON `tokenURI` reflecting live `getPolicyStatus`, plus optional caller-authenticated Pinata IPFS pinning (`PINATA_JWT`) with PII & prototype-pollution stripping. |
| **Frontend & Multi-Wallet UX** (`src/App.jsx`, `src/components/*`) | EIP-6963 MetaMask preference + Core fallback, wrong-network detection & Fuji switch, transaction concurrency lock (`txLockRef`), live weather vs forecast boundary, **LIVE TESTNET** vs **CONTROLLED SIM (Sandbox)** separation, and a built-in **Judge Guide**. |

---

## Setup, Testing & Deployment Instructions

### 1. Environment Configuration
```bash
cp .env.example .env
```
Configure `.env` (never commit `.env`):
- `PRIVATE_KEY`: Deployer / admin key for Fuji contract deployment.
- `ORACLE_PRIVATE_KEY`: Dedicated oracle signing key (must remain server-side only).
- `ALLOW_TEST_SIMULATION`: Set `"true"` for Fuji judge evaluations of `mode: "simulate"` (fails closed with `403` when unset or `"false"`).
- `PINATA_JWT` *(optional)*: Enables IPFS pinning via `/api/pin-metadata`; otherwise verifiable on-chain Base64 `tokenURI` is used automatically.

### 2. Install Dependencies & Run Verification Suite
```bash
npm install
npm run lint
npm run build
npm test
```
- `npm run lint`: Runs `oxlint` across all JS/JSX/MJS modules.
- `npm run build`: Builds the production Vite client bundle (`dist/`).
- `npm test`: Compiles contracts via `solc` (`viaIR: true`) and executes 11 Ganache EVM + API security + Open-Meteo integration tests (`tests/avashield.test.mjs`).

### 3. Deploy Contracts to Avalanche Fuji
```bash
node scripts/deploy.mjs
```
Deploys & links `AvaShieldCertificate` + `AvaShieldV2`, seeds initial pool liquidity, and updates `src/contractConfig.js`, `.env`, `src/components/Footer.jsx`, and `README.md`.

### 4. Local Run & Judge Walkthrough (exact UI flow)
```bash
npm run dev
```
1. Open **`Home`** -> review mission, live Fuji pool reserves, and open **`Judge Guide`** in the header for the interactive 5-minute evaluation checklist (`LIVE TESTNET` vs `CONTROLLED SIM`).
2. Open **`Climate Intel`** -> inspect real Open-Meteo UTC observations vs 5-day NWP forecasts or click **Detect Live GPS**.
3. Open **`Protect Yourself`** -> connect MetaMask on **Avalanche Fuji (`43113`)** (or toggle **`Sandbox`** if testing without test AVAX), select a plan, review policy exclusions, and click **Purchase Policy & Mint NFT**.
4. Open **`Dashboard`** -> verify Policy Status, Claim Eligibility Conditions, click **Claim via Live Oracle** (or **TEST SIMULATION (+10 °C / mm)** when calm weather holds), confirm wallet authorization + Fuji payout tx, and inspect both NFTs under **NFT Certificates**.
5. Open **`Risk Pool`** & **`Transparency`** -> verify live reserved liability, decoded Fuji event logs, security controls, and contract links.

### Hosting Note (Vercel vs Static Hosting)
- **Full Stack (`/api/oracle-attest` + `/api/pin-metadata`):** Requires Node runtime via **Vercel** (`api/*.js`) or `npm run dev` (`vite.config.js` middleware).
- **GitHub Pages (`.github/workflows/deploy.yml`):** Serves static frontend assets only and cannot sign server-side oracle attestations (`Static hosting without serverless functions cannot sign attestations`).

---

## Honest Limitations & Roadmap

- **Current Testnet Constraints:** Single `ORACLE_ROLE` ECDSA signer; single Open-Meteo weather provider; AVAX-denominated testnet liquidity; in-memory sliding-window API rate limits (per serverless instance); single deployer EOA admin on testnet.
- **Future Roadmap (Not Yet Implemented):** Chainlink Functions DON quorum + multi-source NOAA/ECMWF/station medianization, USDC reserve vaults & LP yield tranches, Safe multisig governance, Redis/WAF distributed rate limiting, ERC-4337 gasless onboarding, and external independent smart contract audit prior to mainnet launch.
