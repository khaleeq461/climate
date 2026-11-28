import {
  ArrowRight,
  Cpu,
  Database,
  ExternalLink,
  Globe,
  Layers,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import {
  CONTRACT_ADDRESS,
  CERTIFICATE_CONTRACT_ADDRESS,
  ORACLE_SIGNER_ADDRESS,
} from "../contractConfig";

export default function ArchitectureView({ poolStats, onLaunchMarketplace }) {
  return (
    <div className="space-y-8 pb-6">
      {/* Architecture Overview */}
      <section className="glass-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#10B981]">
              Security, Oracle Trust Model &amp; Architecture
            </span>
            <h1 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">
              Verifiable Parametric Architecture
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
              AvaShield separates untrusted client rendering from signed backend
              meteorological attestations and deterministic on-chain settlement.
            </p>
          </div>

          <button
            type="button"
            onClick={onLaunchMarketplace}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#E84142] to-[#c92a2b] px-5 py-3 text-xs font-bold text-white shadow-lg shadow-[#E84142]/25 transition hover:brightness-110"
          >
            <span>Open Marketplace</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-4">
          <div className="glass-card-subtle rounded-2xl p-4">
            <Globe className="h-5 w-5 text-sky-400" />
            <h3 className="mt-3 text-sm font-bold text-white">
              1. React + Open-Meteo UI
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Separates real observed readings from predictive forecasts, maps
              GPS hubs, and queries read-only Fuji state via multi-RPC fallback.
            </p>
          </div>

          <div className="glass-card-subtle rounded-2xl p-4">
            <Cpu className="h-5 w-5 text-[#10B981]" />
            <h3 className="mt-3 text-sm font-bold text-white">
              2. Authorized Oracle Backend
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Fetches live Open-Meteo observations server-side, checks policy
              eligibility, and signs EIP-191 attestations with{" "}
              <code className="font-mono">ORACLE_PRIVATE_KEY</code>.
            </p>
          </div>

          <div className="glass-card-subtle rounded-2xl p-4">
            <Terminal className="h-5 w-5 text-[#E84142]" />
            <h3 className="mt-3 text-sm font-bold text-white">
              3. AvaShieldV2 Pool Contract
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              OpenZeppelin AccessControl, Pausable, ReentrancyGuard &amp; ECDSA
              verify owner claims, trigger tiers (4.0x tail / 2.5x moderate), and
              80%/90% exposure caps.
            </p>
          </div>

          <div className="glass-card-subtle rounded-2xl p-4">
            <Database className="h-5 w-5 text-amber-400" />
            <h3 className="mt-3 text-sm font-bold text-white">
              4. AvaShieldCertificate ERC-721
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Issues soulbound Policy NFTs upon purchase and immutable Claim
              Receipt NFTs upon verified settlement with zero on-chain PII.
            </p>
          </div>
        </div>
      </section>

      {/* Oracle Trust Model, Limitations & Future Decentralization */}
      <section className="glass-card rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-amber-400" />
          <h2 className="text-xl font-bold text-white">
            Oracle Trust Model, Validation Pipeline &amp; Future Decentralization
          </h2>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="glass-card-subtle rounded-2xl p-4 text-xs leading-relaxed text-slate-300">
            <h3 className="font-bold text-white">
              1. Backend Verification Pipeline
            </h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-slate-300">
              <li>
                <strong>No Client Trigger Trust:</strong> Browser readings are
                display-only; <code className="font-mono">/api/oracle-attest</code>{" "}
                reads <code className="font-mono">AvaShieldV2</code> state directly
                from Fuji RPC and queries Open-Meteo server-side over HTTPS.
              </li>
              <li>
                <strong>Coordinate &amp; Timestamp Validation:</strong> Resolves
                site coordinates via canonical hub registry, embedded on-chain{" "}
                <code className="font-mono">(lat, lon)</code>, or Open-Meteo
                geocoding; enforces UTC timestamp freshness (&le; 1 hour), grid
                distance (&le; 0.5°), and replay nonce uniqueness.
              </li>
              <li>
                <strong>Clear TEST SIMULATION Separation:</strong> Synthetic demo
                events carry <code className="font-mono text-amber-300">TEST SIMULATION</code>{" "}
                labels and set <code className="font-mono">isSimulated = true</code>{" "}
                on-chain.
              </li>
            </ul>
          </div>

          <div className="glass-card-subtle rounded-2xl p-4 text-xs leading-relaxed text-slate-300">
            <h3 className="font-bold text-amber-200">
              2. Honest Trust &amp; Risk Limitations
            </h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-slate-300">
              <li>
                <strong>Single Authorized Signer:</strong> Currently relies on one{" "}
                <code className="font-mono">ORACLE_ROLE</code> ECDSA backend key (
                <code className="font-mono text-[11px]">
                  {ORACLE_SIGNER_ADDRESS}
                </code>
                ), strictly server-isolated via environment secrets.
              </li>
              <li>
                <strong>Single Weather Provider:</strong> Live observations come
                from Open-Meteo without multi-vendor station medianization yet.
              </li>
              <li>
                <strong>Liquidity &amp; AVAX Volatility:</strong> Pool solvency uses
                tiered <code className="font-mono">2.5x–4.0x</code> payouts plus
                80%/90% exposure caps, though extreme regional correlations and
                AVAX price swings remain unhedged until stablecoin pools launch.
              </li>
            </ul>
          </div>

          <div className="glass-card-subtle rounded-2xl p-4 text-xs leading-relaxed text-slate-300">
            <h3 className="font-bold text-[#10B981]">
              3. Future Decentralization Path
            </h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-slate-300">
              <li>
                <strong>Chainlink Functions DON:</strong> Replace the single backend
                signer with a decentralized oracle network running verifiable JS
                adapters inside off-chain consensus.
              </li>
              <li>
                <strong>Multi-Source Climate Quorum:</strong> Aggregate median
                readings across Open-Meteo (ECMWF/GFS), NOAA/PMD ground stations,
                and ERA5 reanalysis before threshold evaluation.
              </li>
              <li>
                <strong>M-of-N Threshold Attestations:</strong> Extend{" "}
                <code className="font-mono">ORACLE_ROLE</code> validation in{" "}
                <code className="font-mono">AvaShieldV2</code> to require M-of-N
                independent feeder signatures and USDC reserve vaults.
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Security Controls Matrix */}
      <section className="glass-card rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-2">
          <Lock className="h-5 w-5 text-[#10B981]" />
          <h2 className="text-xl font-bold text-white">
            OpenZeppelin &amp; Pool Security Controls (Tested via EVM Suite)
          </h2>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: "OpenZeppelin AccessControl + Owner Claim",
              desc: "DEFAULT_ADMIN_ROLE, ORACLE_ROLE, PAUSER_ROLE separation; only msg.sender == policy.holder can claim.",
            },
            {
              title: "ReentrancyGuard + CEI",
              desc: "Mutex lock + Effects-before-Interactions prevents recursive drain during AVAX transfers.",
            },
            {
              title: "ECDSA & Replay Guard",
              desc: "OpenZeppelin ECDSA + usedAttestations[digest] + 1h freshness blocks signature malleability and reuse.",
            },
            {
              title: "Actuarial Tiers & Exposure Caps",
              desc: "4.0x tail / 2.5x moderate tiers, 35°C/30mm floors, 80% single-policy cap, and 90% pool utilization limit.",
            },
            {
              title: "PolicyStatus Lifecycle & Expiry",
              desc: "Explicit Active/Claimed/Expired enum; expirePolicy() releases unspent liability after expiresAt.",
            },
            {
              title: "Soulbound ERC-721 + Emergency Pause",
              desc: "Non-transferable Policy/Claim NFTs (duplicate mint blocked) plus OpenZeppelin Pausable circuit breaker.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="glass-card-subtle rounded-2xl p-4"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                <span>{item.title}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Verified Contract Addresses & Scalability */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="glass-card rounded-3xl p-6">
          <h2 className="text-lg font-bold text-white">
            Verified Avalanche Fuji Contracts
          </h2>
          <div className="mt-4 space-y-3 text-xs">
            <div className="rounded-xl border border-white/10 bg-slate-900/80 p-3.5">
              <div className="text-slate-400">
                AvaShieldV2 Risk Pool ({Number(poolStats.poolBalance).toFixed(4)}{" "}
                AVAX)
              </div>
              <div className="mt-1 break-all font-mono font-semibold text-white">
                {CONTRACT_ADDRESS}
              </div>
              <a
                href={`https://testnet.snowtrace.io/address/${CONTRACT_ADDRESS}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 font-semibold text-[#10B981] hover:underline"
              >
                <span>View on Snowtrace</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            {CERTIFICATE_CONTRACT_ADDRESS && (
              <div className="rounded-xl border border-white/10 bg-slate-900/80 p-3.5">
                <div className="text-slate-400">
                  AvaShieldCertificate (ERC-721)
                </div>
                <div className="mt-1 break-all font-mono font-semibold text-white">
                  {CERTIFICATE_CONTRACT_ADDRESS}
                </div>
                <a
                  href={`https://testnet.snowtrace.io/address/${CERTIFICATE_CONTRACT_ADDRESS}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1 font-semibold text-sky-300 hover:underline"
                >
                  <span>View NFT Contract on Snowtrace</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </div>
        </section>

        <section className="glass-card rounded-3xl p-6">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-[#E84142]" />
            <h2 className="text-lg font-bold text-white">
              Global Scalability Roadmap
            </h2>
          </div>
          <ul className="mt-4 space-y-3 text-xs text-slate-300">
            <li className="rounded-xl border border-white/5 bg-slate-900/60 p-3">
              <strong className="text-white">
                Phase 1 · Avalanche Fuji Validation:
              </strong>{" "}
              End-to-end parametric policies, backend EIP-191 oracle, and
              soulbound Policy/Claim NFTs.
            </li>
            <li className="rounded-xl border border-white/5 bg-slate-900/60 p-3">
              <strong className="text-white">
                Phase 2 · Multi-Oracle &amp; USDC Pools:
              </strong>{" "}
              Chainlink Functions / multi-provider weather quorum + stablecoin
              denominated coverage to eliminate AVAX price volatility.
            </li>
            <li className="rounded-xl border border-white/5 bg-slate-900/60 p-3">
              <strong className="text-white">
                Phase 3 · Institutional Avalanche L1 / Subnet:
              </strong>{" "}
              Dedicated reinsurance pools across South Asia, MENA, and East
              Africa partnering with NGOs and agri-microfinance lenders.
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
