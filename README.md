# AvaShield — Parametric Climate Micro-Insurance on Avalanche

AvaShield is a decentralized parametric climate micro-insurance platform built for climate-vulnerable communities across Pakistan on the **Avalanche Fuji C-Chain**. It replaces slow, opaque claim adjusters with transparent smart contracts and real-time meteorological telemetry, delivering instant **4x coverage payouts** in AVAX whenever pre-agreed extreme heat or heavy rainfall thresholds are breached.

---

## The Problem: Climate Vulnerability in Pakistan

Pakistan consistently ranks among the countries most severely impacted by climate change despite contributing less than 1% of global greenhouse gas emissions:

- **Extreme Heatwaves:** Cities like Multan, Sukkur, Lahore, and Karachi regularly experience temperatures above 45°C–50°C, threatening outdoor workers, smallholder farmers, and energy-strained households.
- **Monsoon & Flash Flooding:** Sudden intense rainfall events across Khyber Pakhtunkhwa (such as Swabi/Topi), Punjab, and Sindh cause rapid crop loss, property damage, and livelihood disruption.
- **Insurance Gap:** Traditional indemnity insurance has high administrative overhead, minimum policy sizes out of reach for low-income families, and claim settlement delays that take weeks or months—precisely when immediate liquidity is needed most.

---

## How AvaShield Solves It on Avalanche

AvaShield uses **parametric micro-insurance** backed by an on-chain AVAX Risk Pool:

1. **Affordable Micro-Premiums:** Residents and farmers can purchase coverage starting with tiny AVAX premiums (e.g., `0.05 AVAX`), receiving guaranteed **4x instant coverage** (`0.20 AVAX`).
2. **Objective Parametric Triggers:** Policies specify a Pakistani city (`Swabi/Topi`, `Lahore`, `Multan`, `Sukkur`, or `Karachi`), a hazard (`Extreme Heat (°C)` or `Heavy Rainfall (mm)`), and an objective trigger threshold.
3. **Live Weather Oracle Telemetry:** The dApp queries real-time temperature and precipitation data from the **Open-Meteo API** for each monitored city's exact GPS coordinates.
4. **Sub-Second Finality on Avalanche:** When an extreme weather threshold is breached (or simulated for live hackathon demonstration), `triggerPayout()` immediately settles the claim on Avalanche Fuji C-Chain and transfers the 4x payout directly to the policyholder's wallet—with every transaction verifiable on Snowtrace.

---

## Tech Stack

- **Smart Contract:** Solidity `^0.8.20` (`contracts/AvaShield.sol`)
- **Blockchain Network:** Avalanche Fuji Testnet (`Chain ID: 43113 / 0xA869`)
- **Frontend Framework:** React + Vite
- **Styling:** Tailwind CSS (dark glassmorphism UI with Avalanche Red `#E84142` & Emerald `#10B981` accents)
- **Web3 Library:** `ethers` v6 (`BrowserProvider`, `JsonRpcProvider`, `Contract`, `parseEther`, `formatEther`)
- **Icons:** `lucide-react`
- **Weather Oracle Feed:** Open-Meteo REST API (`temperature_2m`, `precipitation`)

---

## Smart Contract Overview (`contracts/AvaShield.sol`)

- `fundPool()` / `receive()`: Allows sponsors, NGOs, or liquidity providers to fund the AVAX risk pool.
- `buyPolicy(string _city, string _hazardType, uint256 _threshold)`: Payable function creating a policy with `payoutAmount = msg.value * 4`.
- `triggerPayout(uint256 _policyId, uint256 _observedValue)`: Verifies `_observedValue >= policy.threshold`, marks the policy as claimed, and transfers `payoutAmount` directly to `policy.holder`.
- `getPoolBalance()` & `getUserPolicies(address _user)`: View functions powering the live dashboard.
- Events: `PoolFunded`, `PolicyCreated`, `PayoutExecuted`.

---

## Setup & Deployment Steps

### 1. Install Dependencies
```bash
npm install
```

### 2. Deploy the Smart Contract to Avalanche Fuji
1. Ensure `.env` contains your funded Avalanche Fuji deployer `PRIVATE_KEY` (get test AVAX from the [Avalanche Fuji Faucet](https://core.app/tools/testnet-faucet/)).
2. Run the automated deployment script (compiles with `solc`, deploys to Fuji, funds the pool, and updates `src/contractConfig.js`, the app footer, and this README):
   ```bash
   node scripts/deploy.mjs
   ```

<!-- DEPLOYED_CONTRACT_START -->
## Deployed Contract (Avalanche Fuji Testnet)

- **Contract Address:** `0x5626838154fC39F182FE8B5C4346944F7312d41D`
- **Snowtrace Explorer:** [https://testnet.snowtrace.io/address/0x5626838154fC39F182FE8B5C4346944F7312d41D](https://testnet.snowtrace.io/address/0x5626838154fC39F182FE8B5C4346944F7312d41D)
<!-- DEPLOYED_CONTRACT_END -->

### 3. Run the Frontend Locally
```bash
npm run dev
```

Open the local URL printed by Vite in your browser, connect MetaMask (AvaShield will prompt to add/switch to Avalanche Fuji automatically), purchase a policy, view live Open-Meteo weather telemetry, and test **"Simulate Extreme Weather & Trigger Payout"**.
