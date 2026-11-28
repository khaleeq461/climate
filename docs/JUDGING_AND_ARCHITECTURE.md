# AvaShield — Technical Architecture & International Judging Dossier

> **Status & Transparency Notice:** AvaShield is a working full-stack Web3 prototype deployed on **Avalanche Fuji C-Chain (43113)**. Every smart contract, API endpoint, actuarial cap, and NFT flow documented as live below is implemented in this repository. All forward-looking decentralization, stablecoin, and scaling items are explicitly tagged **Roadmap (Not Yet Implemented)**. Security testing reflects an **internal engineering audit**; no external third-party audit has been performed.

---

## 1. Real-World Problem & Impact Statement

### Why Climate Micro-Insurance Is Needed
Weather disasters are no longer rare tail anomalies. Heatwaves exceeding 40–48°C and flash monsoon deluges routinely halt outdoor wage labor, scorch smallholder harvests, and flood rural and coastal micro-enterprises across South Asia, MENA, Sub-Saharan Africa, and Latin America. Over 3 billion people live in climate-exposed regions where losing two weeks of income pushes families into high-interest debt.

### Why Traditional Indemnity Insurance Fails Vulnerable Populations
1. **Unit Economics Breakdown:** Sending a physical claims adjuster to verify losses on a \$150 smallholder crop or \$80 street-vendor policy often costs more than the policy itself, forcing legacy insurers to impose high minimum premiums or reject micro-policies entirely.
2. **Prohibitive Payout Latency (60–180 Days):** Manual inspection, paperwork, and loss-adjustment disputes delay cash relief for months—long after distressed families have sold livestock or skipped medical/school expenses.
3. **Opaque Balance Sheets & Counterparty Distrust:** Policyholders in emerging markets cannot verify whether an insurer holds enough liquid reserves to pay correlated regional disasters or prevent discretionary claim denials.

### Why Parametric Insurance Fits
Parametric insurance removes manual damage assessments completely. Coverage pays a deterministic amount automatically whenever a pre-agreed, measurable environmental index (such as temperature $\ge 40^\circ\text{C}$ or precipitation $\ge 50\ \text{mm}$) breaches at the insured site within the policy window—cutting claim adjustment overhead and reducing settlement from months to seconds.

### Why Blockchain Adds Essential Value
1. **Ring-Fenced Reserve Solvency:** `AvaShieldV2` publicly locks 100% of every active policy's obligation (`totalReservedLiability`) and enforces single-policy (`80%`) and portfolio utilization (`90%`) caps before issuing a policy. Nobody can sell uncovered policies.
2. **Non-Discretionary Settlement:** Once a valid oracle attestation matches policy coordinates, active window, and threshold breach, the contract executes the payout deterministically—no human agent can stall or deny payment.
3. **Portable Zero-PII Audit Trail:** On-chain events and soulbound ERC-721 certificates give NGOs, municipal partners, and holders cryptographic proof of coverage and payout settlement without publishing sensitive personal data on-chain.

### Why Avalanche Is Appropriate
- **Sub-Second Finality:** Disaster liquidity needs rapid settlement; Avalanche Snowman consensus finalizes payout transactions in under 2 seconds.
- **Micro-Transaction Economics:** Low C-Chain gas fees make \$5–\$50 micro-policies economically viable without gas costs eclipsing the premium.
- **Horizontal L1 / Institutional Scaling (Roadmap):** Avalanche's native multi-chain L1 architecture provides a direct future path for sovereign or NGO-operated regional climate pools with custom compliance rules.

---

## 2. System & User Journey Diagrams

### End-to-End Platform Architecture

```mermaid
flowchart LR
  subgraph Client["React + Vite Frontend (Client Tier — Display & Wallet Signing Only)"]
    UI["Landing / Marketplace / Climate Intel / Dashboard / Risk Pool / Judge Guide"]
    MM["MetaMask / Core (EIP-6963, Avalanche Fuji 43113)"]
  end

  subgraph Weather["External Environmental Telemetry"]
    OM["Open-Meteo Weather API (UTC Observations + 5d Forecasts)"]
    GEO["BigDataCloud Reverse Geocoding (Live GPS)"]
  end

  subgraph Backend["Serverless Security & Oracle Layer (/api/*)"]
    OA["POST /api/oracle-attest (16KB Cap · Rate Limit 20/min · EIP-191 Caller Auth)"]
    PM["POST /api/pin-metadata (PII Strip · Proto Guard · Optional Pinata IPFS)"]
    OS["lib/oracleService.mjs (On-Chain State Check · Freshness <= 1h · Dist <= 0.5 deg)"]
    KEY["ORACLE_PRIVATE_KEY (Server Env Only · Never Exposed to Browser)"]
  end

  subgraph Chain["Avalanche Fuji C-Chain (43113 / 0xA869)"]
    POOL["AvaShieldV2 Pool Contract (AccessControl · Pausable · ReentrancyGuard · ECDSA)"]
    NFT["AvaShieldCertificate ERC-721 (Soulbound Policy & Claim Receipt NFTs)"]
  end

  UI -->|Read weather| OM
  UI -->|Live GPS lookup| GEO
  UI -->|Sign tx & caller auth| MM
  MM -->|buyPolicy / expirePolicy / fundPool| POOL
  MM -->|Signed auth + policyId| OA
  OA --> OS
  OS -->|Read active policy & replay digest| POOL
  OS -->|Verify UTC reading & coords| OM
  OS -->|Sign EIP-191 digest| KEY
  OS -->|Attestation payload + sig| UI
  MM -->|claimWithAttestation| POOL
  POOL -->|mintPolicyCertificate / mintClaimReceipt| NFT
  UI -->|Pin clean certificate JSON| PM
```

### Four-Step Policyholder Lifecycle

```mermaid
sequenceDiagram
  actor User as Insured Holder / Judge
  participant App as AvaShield Web App
  participant Wallet as MetaMask (Fuji 43113)
  participant Oracle as /api/oracle-attest
  participant V2 as AvaShieldV2 Pool
  participant ERC721 as AvaShieldCertificate

  Note over User,ERC721: Step 1 — Climate Monitoring & Configuration
  User->>App: Choose hub or live GPS + hazard threshold (>=35C / >=30mm)
  App->>User: Display live UTC telemetry + 2.5x/4.0x actuarial quote & exclusions

  Note over User,ERC721: Step 2 — On-Chain Policy Purchase & Policy NFT
  User->>Wallet: Confirm buyPolicy(city, hazard, threshold, duration) + AVAX
  Wallet->>V2: Lock premium & reserve 2.5x-4.0x in totalReservedLiability
  V2->>ERC721: mintPolicyCertificate(holder, policyId, ...)
  ERC721-->>User: Soulbound Policy NFT minted (non-transferable, zero PII)

  Note over User,ERC721: Step 3 — Authorized Oracle Verification
  User->>Wallet: Sign EIP-191 ownership challenge (Policy ID, Mode, Timestamp)
  Wallet->>Oracle: POST /api/oracle-attest + caller signature
  Oracle->>V2: Verify policy Active, non-expired & unused digest
  Oracle-->>App: Return ORACLE_ROLE EIP-191 attestation (valid 1h)

  Note over User,ERC721: Step 4 — Deterministic Settlement & Claim NFT
  User->>Wallet: Submit claimWithAttestation(policyId, observedValue, ts, hash, isSimulated, sig)
  Wallet->>V2: Verify ECDSA signer, owner match & expiration
  V2-->>User: Transfer AVAX payout directly to holder wallet
  V2->>ERC721: mintClaimReceipt(holder, policyId, payout, attestationHash, isSimulated)
  ERC721-->>User: Immutable Claim Receipt NFT issued post-payout
```

---

## 3. Smart Contract Documentation

### Active Contracts (Avalanche Fuji Testnet)

| Contract | Deployed Address | Role |
| :--- | :--- | :--- |
| **AvaShieldV2 Risk Pool** | `0xe0096a1E8d1527D5031B6C156974C4BC337d8351` | Core parametric underwriting, reserve lock, oracle verification, and payouts |
| **AvaShieldCertificate** | `0x30Ed30514aDd393e134129D2B8D685D6A491bA4D` | Soulbound ERC-721 Policy & Claim Receipt certificate issuer |
| **Authorized Oracle Signer** | `0x788E54a6669E0c5341c4d825dE3336efd740a79F` | Dedicated off-chain key holding `ORACLE_ROLE` |
| **Legacy V1 Archive** (`AvaShield.sol`) | `0x5626838154fC39F182FE8B5C4346944F7312d41D` | `@custom:deprecated` V1 historical archive — **do not use in production** |

### How the Risk Pool & Payout Calculations Work (`AvaShieldV2.sol`)
- **OpenZeppelin Security Base:** Inherits `AccessControl` (`DEFAULT_ADMIN_ROLE`, `ORACLE_ROLE`, `PAUSER_ROLE`), `Pausable`, `ReentrancyGuard`, `ECDSA`, and `MessageHashUtils`.
- **Premium & Duration Bounds:** `MIN_PREMIUM = 0.005 ether`, `MAX_PREMIUM = 10 ether`, `MIN_DURATION = 1 days`, `MAX_DURATION = 90 days`.
- **Actuarial Tiered Multiplier (`calculateCoverage`):**
  - Enforces minimum actuarial trigger floors: **`35°C`** for Heat and **`30 mm`** for Rainfall (`ThresholdBelowActuarialFloor` otherwise).
  - **Tail Risk Tier (`4.0x` / `40,000 bps`):** Activated strictly for severe thresholds ($\ge 40^\circ\text{C}$ heat or $\ge 50\ \text{mm}$ rain).
  - **Moderate Tier (`2.5x` / `25,000 bps`):** Activated for moderate thresholds ($35\text{--}39^\circ\text{C}$ heat or $30\text{--}49\ \text{mm}$ rain).
- **Pool Solvency & Exposure Caps:**
  - `totalReservedLiability` locks 100% of active policy payout obligations.
  - **Single-Policy Exposure Cap:** Coverage cannot exceed **`80%`** (`maxSinglePolicyBps = 8000`) of post-premium pool balance.
  - **Portfolio Utilization Cap:** Total reserved liability across all active policies cannot exceed **`90%`** (`maxPoolUtilizationBps = 9000`) of the pool balance.
  - `expirePolicy(policyId)` lets anyone release unspent reserves back to free liquidity once `block.timestamp > expiresAt`.
  - `withdrawExcessLiquidity(to, amount)` is restricted to `DEFAULT_ADMIN_ROLE` and strictly bounded to `address(this).balance - totalReservedLiability` so insured reserves can never be withdrawn.
- **Metadata Input Sanitization (`_isSafeText`):** Rejects ASCII control characters (`< 0x20`, `0x7f`) and JSON/SVG markup bytes (`"`, `\`, `<`, `>`, `&`) on-chain while permitting UTF-8 symbols such as `°`.

---

## 4. Oracle Architecture Documentation (`lib/oracleService.mjs`, `api/oracle-attest.js`)

Frontend weather charts are strictly informational and **cannot** trigger payouts. Settlement requires an EIP-191 ECDSA signature produced server-side:

1. **API Boundary Security (`lib/apiSecurity.mjs`):**
   - `16KB` (`16384` bytes) max request payload cap (`413`).
   - Sliding-window per-IP rate limiting: `20 req/min` on `POST /api/oracle-attest`, `60 req/min` on `GET /api/oracle-attest`.
   - Caller ownership authentication (`requireAuth: true`): caller must sign `AvaShield Oracle Claim Authorization\nPolicy ID: <id>\nMode: <mode>\nTimestamp: <ts>` within a 300s clock window, verified against on-chain `policy.holder` (`401`).
2. **On-Chain Eligibility Check:** Reads `policies(policyId)` directly from Fuji RPC to verify policy existence (`404`), `active && !claimed && !expired` (`409`), and active timestamp window.
3. **Environmental & Spatial Verification:**
   - Resolves coordinates from the curated corridor table, coordinates embedded in `policy.city`, or Open-Meteo geocoding; rejects browser coordinate overrides deviating by $> 0.5^\circ$ (`400`).
   - Queries Open-Meteo `current` UTC telemetry independently server-side, verifies feed age $\le 3600\text{s}$ (`MAX_ATTESTATION_VALIDITY_SEC`) and clock skew $\le 300\text{s}$, and verifies `observedValue >= threshold` (`422` otherwise).
4. **Replay & Simulation Isolation:**
   - Binds digest across `(chainId, contractAddress, policyId, holder, city, hazardType, observedValue, observedTimestamp, dataSourceHash, isSimulated)`.
   - Verifies `usedAttestations(ethSignedHash)` on-chain before returning (`409`).
   - `mode: "simulate"` fails closed unless `ALLOW_TEST_SIMULATION === "true"` in server environment secrets (`403` otherwise), and permanently stamps `isSimulated = true` in both `PayoutExecuted` and Claim Receipt NFT metadata.
5. **Strict Key Isolation:** Reads only `process.env.ORACLE_PRIVATE_KEY` (no silent fallback to admin `PRIVATE_KEY`).

---

## 5. NFT Architecture Documentation (`AvaShieldCertificate.sol`, `api/pin-metadata.js`)

### What AvaShield Certificates Achieve
- **Tamper-Proof Parametric Policy Proof:** Every policy purchase mints a **Soulbound Policy Certificate NFT (`certType = PolicyCertificate`)** recording Policy ID, hub, hazard type, threshold, coverage amount, issue/expiry timestamps, contract links, and **live policy status** fetched dynamically from `AvaShieldV2.getPolicyStatus()`.
- **Auditable Settlement Proof:** After `claimWithAttestation` successfully transfers AVAX (`payout -> try/catch mintClaimReceipt` order prevents malicious ERC-721 receiver hooks from blocking settlement), a **Claim Receipt NFT (`certType = ClaimReceipt`)** mints referencing the policy ID, observed value, payout amount, claim timestamp, EIP-191 `attestationHash`, and `TEST SIMULATION` vs `Live Weather Oracle` provenance.
- **Anti-Transferability & Non-Bypass Invariants:**
  - Overrides ERC-721 `_update`, `approve`, and `setApprovalForAll` to revert with `SoulboundCertificateNonTransferable`.
  - NFT ownership never bypasses `AvaShieldV2` claim checks (`claimWithAttestation` checks `msg.sender == policy.holder` directly).
  - Enforces one Policy Certificate and one Claim Receipt per `policyId` (`DuplicateCertificate`).
- **Zero-PII Metadata & IPFS Guard:** On-chain deterministic Base64 JSON + embedded SVG contains zero names, emails, phones, home addresses, or wallet PII. `POST /api/pin-metadata` strips prototype-pollution (`__proto__`, `constructor`, `prototype`) and PII keys (`400`) and verifies caller signature against `cert.ownerOf(tokenId)` (`401`) when `requireAuth` or `PINATA_JWT` is active. On-chain `setIpfsTokenURI` rejects schemes outside `ipfs://` and `https://`.

---

## 6. Security Audit Summary (Internal Engineering Audit)

| Item | Severity | Status | Notes |
| :--- | :--- | :--- | :--- |
| Legacy V1 `triggerPayout` lack of auth | Critical (Archival) | Mitigated | Unused by UI/V2; marked `@custom:deprecated`. |
| Unescaped strings in on-chain SVG/JSON `tokenURI` | High | Fixed & Verified | `_isSafeText` + `_hasValidUriPrefix` deployed on Fuji. |
| Fail-open `ALLOW_TEST_SIMULATION` & key fallback | High | Fixed & Verified | Strict `=== "true"` opt-in; dedicated `ORACLE_PRIVATE_KEY`. |
| Unauthenticated oracle/pin APIs, body exhaustion, error leakage | High | Fixed & Verified | Caller EIP-191 auth (`401`), `16KB` cap (`413`), rate limits (`429`), sanitized `500`. |
| Client concurrent tx race | Medium | Fixed | `txLockRef` mutex in `src/App.jsx`. |

---

## 7. Real-World Business Model, Competition & Roadmap

### Competitive Differentiation
- **vs. Traditional Micro-Insurance:** Eliminates human adjusters and 60–180 day settlement lag; provides publicly verifiable solvency ratios before premium payment.
- **vs. Generic Web3 Mock Demos:** Uses genuine Open-Meteo UTC feeds (strictly separated from forecasts), server-side EIP-191 oracle verification with replay/freshness bounds, actuarial 4x/2.5x reserve caps, and soulbound dual-stage ERC-721 certificates—not client-triggered payouts or flat unsustainable multipliers.

### Business & Sustainability Model
1. **Actuarial Reserve Solvency:** Moderate risk triggers pay `2.5x`; severe tail events pay `4.0x`, preventing adverse selection while capping single-policy exposure (`80%`) and total utilization (`90%`).
2. **Protocol Underwriting Spread (Roadmap):** Sustainable fee capture built into institutional liquidity pools and reinsurance tranches once stablecoin vaults replace native testnet AVAX.
3. **B2B2C Distribution (Roadmap):** API/white-label integration with agricultural cooperatives, climate NGOs, and rural microfinance lenders sponsoring group seasonal policies.

### Future Development Roadmap *(Explicitly Future Work — Not Yet Built)*
1. **Chainlink Functions DON + M-of-N Oracle Quorum:** Replace the single `ORACLE_ROLE` signer with decentralized multi-node execution across Open-Meteo, NOAA, ECMWF ERA5, and regional meteorological stations.
2. **USDC Stablecoin Vaults & Tranched Liquidity Providers:** Eliminate native token price volatility for farmers and allow DeFi/impact LPs to earn yield backed by diversified climate corridors.
3. **Production Infrastructure Hardening:** Migrate `DEFAULT_ADMIN_ROLE` to a Safe multisig, move rate limiting to Redis/Upstash + Vercel WAF, add ERC-4337 gasless onboarding, and engage an independent external security audit before mainnet launch.
4. **Sovereign Avalanche L1 Deployment:** Launch permissioned municipal/NGO L1 subnets for high-volume regional subsidies.

---

## 8. Two-Minute Elevator Pitch & Five-Minute Judge Demonstration Script

### Two-Minute Elevator Pitch
> "Every extreme heatwave above 42°C or sudden flash flood hits millions of smallholder farmers and outdoor workers within hours—yet traditional insurance takes 60 to 180 days to send adjusters, charge 30% overhead, and leaves families guessing whether claims will ever be paid.
>
> **AvaShield** is decentralized parametric climate micro-insurance on **Avalanche** that turns verified climate data into instant financial relief. Policyholders connect a wallet, select a monitored hub or live GPS location, choose a heat or rainfall threshold, and lock a small micro-premium in `AvaShieldV2`. Unlike naive 4x hackathon demos, AvaShield enforces actuarial threshold floors, caps moderate triggers at **2.5x** and severe tail events at **4.0x**, locks **100% of covered payouts** in on-chain reserves, and caps pool utilization at **90%** so no policy is ever under-collateralized. Every policyholder immediately receives a **soulbound ERC-721 Policy Certificate NFT** with zero personal data on-chain.
>
> Crucially, the frontend never triggers payouts. When extreme weather hits, our server-side oracle verifies live Open-Meteo UTC observations against the policy's on-chain coordinates and active window, requires an EIP-191 caller signature from the policy owner, and issues a time-bounded EIP-191 attestation. Once `claimWithAttestation` verifies that signature on Avalanche Fuji, funds settle directly to the policyholder in seconds and mint an immutable **Claim Receipt NFT**. AvaShield is deployed live on Fuji today with 11 automated security & integration tests—ready to scale from a single-signer pilot into a Chainlink DON, USDC-collateralized international climate safety net."

### Five-Minute Live Judge Demonstration Script

1. **Minute 0:00 – 0:45 | Problem, Metrics & Navigation (`Home` tab)**
   - Point out the live Fuji Pool Balance, Unreserved Liquidity, Utilization Bar (`<= 90%` cap), and real-time Open-Meteo temperatures across the 5 corridor cards.
   - Open **Judge Guide** (`Judge Guide` button in top bar) to show the 6-step live evaluation checklist and the strict toggle separating **LIVE TESTNET** (`43113`) from **CONTROLLED SIM (Sandbox)**.
2. **Minute 0:45 – 1:45 | Climate Telemetry Integrity (`Climate Intel` tab)**
   - Show the **Indus-Basin Pilot Radar · Global GPS Supported** map, select a hub (or click **Detect Live GPS**), and show how **Observed UTC Readings** (oracle-eligible) are explicitly separated from **5-Day Predictive Forecasts** (display-only) alongside the transparent risk formula.
3. **Minute 1:45 – 3:00 | Underwrite & Mint Policy NFT (`Protect Yourself` tab)**
   - Connect MetaMask on **Avalanche Fuji (`43113`)** (or turn on `Sandbox` in the navbar if evaluating without test AVAX).
   - Pick a tail plan (e.g., *Multan Agri-Heat Shield*, `>= 42°C`, `0.01 AVAX` premium -> `4.0x / 0.04 AVAX` cover). Point out **Policy Terms & Exclusions** (`< 35°C` heat / `< 30mm` rain rejected, single-owner claim rule, `80%` / `90%` caps).
   - Click **Purchase Policy & Mint NFT** -> wait for Fuji confirmation toast -> policy & NFT #1 appear immediately.
4. **Minute 3:00 – 4:15 | Oracle Attestation, Payout & Claim Receipt NFT (`Dashboard` tab)**
   - Inspect **Policy Lifecycle Filter**, threshold proximity bar, and the 4 **Claim Eligibility Conditions** (`Owner Match`, `Time Window`, `Live Trigger`, `/api/oracle-attest`).
   - Click **Claim via Live Oracle** when weather breaches, OR click **TEST SIMULATION (+10 °C)** to run a clearly stamped synthetic event on Fuji -> confirm EIP-191 caller signature + `claimWithAttestation` tx -> observe `4x AVAX` payout, status changing to `Paid Out`, and switch to **NFT Certificates** sub-tab to verify both SVG cards, `TEST SIMULATION` vs `Live Weather Oracle` badge, and Snowtrace explorer links.
5. **Minute 4:15 – 5:00 | Solvency Ledger & Security Transparency (`Risk Pool` & `Transparency` tabs)**
   - Open **Risk Pool** to view updated `Reserved Liability`, `Free Liquidity`, `Payouts Disbursed`, and decoded on-chain event history.
   - Open **Transparency** to inspect verified contract addresses, OpenZeppelin security matrix, API hardening (`16KB` limit, rate limit, caller auth), honest single-signer limitation, and Phase 2–3 Chainlink DON + USDC roadmap.
