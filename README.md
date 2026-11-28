# AvaShield — Parametric Climate Micro-Insurance on Avalanche

**Climate Protection. Automated. Transparent. Instant.**

AvaShield is a full-stack decentralized parametric climate micro-insurance platform built on **Avalanche Fuji C-Chain**, combining a security-hardened Solidity pool (`AvaShieldV2`), soulbound ERC-721 certificates (`AvaShieldCertificate`), an EIP-191 backend weather oracle signer, and real-time Open-Meteo meteorological intelligence.

---

## Problem & Solution

Traditional indemnity insurance fails climate-vulnerable farmers, workers, and households across Pakistan's Indus Basin and emerging markets due to:
- High minimum premiums and 25–40% underwriting/adjuster overhead
- 60–180 day post-disaster claim inspections before families receive cash relief
- Opaque balance sheets and disputed payouts

**How AvaShield Solves It:**
1. **Actuarial Micro-Premiums + On-Chain Reserve Caps:** Built with OpenZeppelin `AccessControl`, `Pausable`, `ReentrancyGuard`, `ECDSA`, and `ERC721`. Severe tail triggers (`>= 40°C` / `>= 50mm`) earn **4.0x** cover and moderate triggers (`35–39°C` / `30–49mm`) earn **2.5x** cover, constrained by an **80% single-policy exposure cap** and **90% pool utilization limit**.
2. **Owner-Only Settlement & Soulbound ERC-721 NFTs:** Only `policy.holder` can claim (`NotPolicyOwner` otherwise). Every policy mints a non-transferable **Policy Certificate NFT** and verified settlement mints an immutable **Claim Receipt NFT** with zero personal data on-chain.
3. **Verifiable Oracle Attestations:** Payouts cannot be triggered by unverified client API inputs. A dedicated backend oracle (`/api/oracle-attest`) independently fetches live **Open-Meteo** observations, verifies threshold breach and policy eligibility, and signs an EIP-191 attestation verified on-chain via `ORACLE_ROLE` ECDSA with freshness and replay guards.

---

## Tech Stack

- **Smart Contracts:** Solidity `^0.8.20` + OpenZeppelin Contracts `v5.0.2` (`AvaShieldV2.sol`, `AvaShieldCertificate.sol`, legacy `AvaShield.sol`)
- **Network:** Avalanche Fuji C-Chain (`Chain ID: 43113 / 0xA869`)
- **Frontend:** React 19, Vite 8, Tailwind CSS v4, `lucide-react`, `ethers` v6 (EIP-6963 multi-wallet + RPC fallback)
- **Oracle & Serverless API:** Node.js + Vercel Serverless Functions (`api/oracle-attest.js`, `api/pin-metadata.js`, `lib/oracleService.mjs`)
- **Weather Telemetry:** Open-Meteo API (`current`, `past_days=3` historical observations, `forecast_days=5` projections) + BigDataCloud reverse-geocoding for GPS detection
- **Automated Testing:** `node:test` + `ganache` EVM security suite (`tests/avashield.test.mjs`)

---

## Actuarial 4x Sustainability & Oracle Limitations

- **Why Flat 4x Needed Guardrails:** A naive 4.0x multiplier breaks pool math whenever actual trigger frequency exceeds 25% (`p * 4 > 1`) or users pick thresholds near ambient weather (`30°C`). `AvaShieldV2.calculateCoverage()` enforces threshold floors (`35°C` heat / `30mm` rain), restricts `4.0x` strictly to tail risks (`>= 40°C` / `>= 50mm`), scales moderate triggers to `2.5x`, caps any single policy at `80%` of post-premium pool balance, and caps total reserved liability at `90%` of the pool.
- **Server-Side Verification:** `/api/oracle-attest` reads policy thresholds from Fuji RPC and fetches Open-Meteo observations directly on the server before signing EIP-191 digests bound to `(chainId, contractAddress, policyId, holder, city, hazardType, observedValue, observedTimestamp, dataSourceHash, isSimulated)`.
- **Controlled Testnet Simulations:** When `ALLOW_TEST_SIMULATION=true` on Fuji Testnet, judges can execute a controlled simulation (`mode: "simulate"`), which is permanently tagged `isSimulated = true` on-chain in both `PayoutExecuted` and the Claim Receipt NFT.
- **Limitations Documented:**
  1. Uses a single authorized `ORACLE_ROLE` ECDSA signer in this testnet release (planned Phase 2 upgrade: Chainlink Functions decentralized quorum).
  2. Serverless signing endpoints require Vercel or `npm run dev` (pure static hosting like GitHub Pages cannot run `/api/oracle-attest`).
  3. Coverage is AVAX-denominated (exposing premiums/payouts to token volatility vs. USDC) and liquidity remains bounded under correlated extreme disasters until reinsured.
  4. Certificate NFTs use deterministic on-chain Base64 JSON `tokenURI` by default and pin to IPFS when `PINATA_JWT` is set in `.env`.

---

## Setup, Testing & Deployment

### 1. Configure Environment
Copy `.env.example` to `.env` (never commit `.env`):
```bash
cp .env.example .env
```
Populate `PRIVATE_KEY` and `ORACLE_PRIVATE_KEY` with Avalanche Fuji testnet keys.

### 2. Install & Run Automated Security Tests
```bash
npm install
npm test
```
Tests verify ERC-721 compliance, soulbound transfer restrictions, 4x solvency reservation, ECDSA signature & replay protection, reentrancy resistance (`ReentrantAttacker`), policy expiration liquidity release, emergency pause, and weather risk analysis.

### 3. Deploy Contracts to Avalanche Fuji
```bash
node scripts/deploy.mjs
```
Compiles `AvaShieldCertificate.sol` and `AvaShieldV2.sol` via `solc`, deploys and links both contracts, seeds the risk pool, and updates `src/contractConfig.js`, `.env`, `Footer.jsx`, and this README.

<!-- DEPLOYED_CONTRACT_START -->
## Deployed Contracts (Avalanche Fuji Testnet)

- **AvaShieldV2 Risk Pool:** `0xe0096a1E8d1527D5031B6C156974C4BC337d8351` ([Snowtrace](https://testnet.snowtrace.io/address/0xe0096a1E8d1527D5031B6C156974C4BC337d8351))
- **AvaShieldCertificate (ERC-721 NFT):** `0x30Ed30514aDd393e134129D2B8D685D6A491bA4D` ([Snowtrace](https://testnet.snowtrace.io/address/0x30Ed30514aDd393e134129D2B8D685D6A491bA4D))
- **Authorized Oracle Signer:** `0x788E54a6669E0c5341c4d825dE3336efd740a79F`
<!-- DEPLOYED_CONTRACT_END -->

### 4. Run Locally / Build for Production
```bash
npm run lint
npm run build
npm run dev
```

---

## Judge Demonstration Guide (60 Seconds)

1. Open **Overview** to review the mission, protocol metrics, and live regional risk hubs.
2. Open **Marketplace**, connect MetaMask on Avalanche Fuji (`0xA869`), detect GPS or pick a preset, and click **Purchase Policy & Mint NFT** (`0.02 AVAX` → `0.08 AVAX` 4x cover).
3. Open **Dashboard & NFTs** → inspect your active policy and view your soulbound **Policy NFT** (`Token #1`, Base64 JSON/SVG metadata, Snowtrace link).
4. Click **Simulate Controlled Climate Event (+10)** to request an oracle-signed testnet attestation from `/api/oracle-attest` and execute `claimWithAttestation` on Fuji → observe the `4x` AVAX payout, **Claim Receipt NFT** mint, and Snowtrace verification link.
5. Visit **Weather & Pool** and **Security & Docs** to review observed vs. forecast separation, pool reserved liabilities, and security controls.
