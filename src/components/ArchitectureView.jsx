import {
  ArrowRight,
  Cpu,
  Database,
  ExternalLink,
  Globe,
  Layers,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { CONTRACT_ADDRESS } from "../contractConfig";

export default function ArchitectureView({ poolBalance, onLaunchApp }) {
  return (
    <div className="space-y-8 pb-6">
      {/* Header Banner */}
      <section className="glass-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#10B981]">
              Technical &amp; Impact Brief for Judges
            </span>
            <h1 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">
              System Architecture &amp; Scalability Roadmap
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
              Built on Avalanche Fuji C-Chain with Solidity ^0.8.20, Ethers.js v6,
              EIP-6963 multi-wallet discovery, and Open-Meteo real-time
              meteorological telemetry.
            </p>
          </div>

          <button
            type="button"
            onClick={onLaunchApp}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#E84142] to-[#c92a2b] px-5 py-3 text-xs font-bold text-white shadow-lg shadow-[#E84142]/25 transition hover:brightness-110"
          >
            <span>Open Live dApp</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* 4-Layer Architecture Pipeline */}
        <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-4">
          <div className="glass-card-subtle rounded-2xl p-4">
            <Globe className="h-5 w-5 text-sky-400" />
            <h3 className="mt-3 text-sm font-bold text-white">
              1. Client &amp; GPS Telemetry
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              React + Tailwind dark UI resolves user GPS coordinates via browser
              Geolocation + BigDataCloud and renders the Indus-Basin radar map.
            </p>
          </div>

          <div className="glass-card-subtle rounded-2xl p-4">
            <Cpu className="h-5 w-5 text-[#10B981]" />
            <h3 className="mt-3 text-sm font-bold text-white">
              2. Weather Risk Analyzer
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Open-Meteo streams 60s current readings and 5-day forecasts to score
              heat/flood proximity and recommend parametric thresholds.
            </p>
          </div>

          <div className="glass-card-subtle rounded-2xl p-4">
            <Terminal className="h-5 w-5 text-[#E84142]" />
            <h3 className="mt-3 text-sm font-bold text-white">
              3. Ethers v6 &amp; EIP-6963
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Multi-RPC fallback pre-estimates gas and catches reverts before
              MetaMask signs via EIP-6963 provider routing.
            </p>
          </div>

          <div className="glass-card-subtle rounded-2xl p-4">
            <Database className="h-5 w-5 text-amber-400" />
            <h3 className="mt-3 text-sm font-bold text-white">
              4. AvaShield.sol Pool
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Stores policies on-chain, enforces 4x solvency (`payout = 4 *
              premium`), verifies threshold breach, and settles AVAX directly.
            </p>
          </div>
        </div>
      </section>

      {/* Comparison Table */}
      <section className="glass-card rounded-3xl p-6 sm:p-8">
        <h2 className="text-xl font-bold text-white">
          Traditional Indemnity Insurance vs. AvaShield
        </h2>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th className="py-3 pr-4 font-semibold uppercase tracking-wider">
                  Dimension
                </th>
                <th className="py-3 pr-4 font-semibold uppercase tracking-wider">
                  Traditional Insurance
                </th>
                <th className="py-3 font-semibold uppercase tracking-wider text-[#10B981]">
                  AvaShield (Avalanche)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-300">
              <tr>
                <td className="py-3.5 pr-4 font-semibold text-white">
                  Claim Settlement Time
                </td>
                <td className="py-3.5 pr-4 text-slate-400">60 – 180 days</td>
                <td className="py-3.5 font-semibold text-[#6ee7b7]">
                  &lt; 1 second (Avalanche finality)
                </td>
              </tr>
              <tr>
                <td className="py-3.5 pr-4 font-semibold text-white">
                  Minimum Premium
                </td>
                <td className="py-3.5 pr-4 text-slate-400">
                  High annual minimum
                </td>
                <td className="py-3.5 font-semibold text-[#6ee7b7]">
                  Micro-premiums (0.01 – 0.05 AVAX)
                </td>
              </tr>
              <tr>
                <td className="py-3.5 pr-4 font-semibold text-white">
                  Verification Mechanism
                </td>
                <td className="py-3.5 pr-4 text-slate-400">
                  Manual field adjusters &amp; paperwork
                </td>
                <td className="py-3.5 font-semibold text-[#6ee7b7]">
                  Objective Open-Meteo parametric triggers
                </td>
              </tr>
              <tr>
                <td className="py-3.5 pr-4 font-semibold text-white">
                  Pool Transparency
                </td>
                <td className="py-3.5 pr-4 text-slate-400">
                  Opaque corporate balance sheet
                </td>
                <td className="py-3.5 font-semibold text-[#6ee7b7]">
                  100% public on Snowtrace ({Number(poolBalance).toFixed(4)} AVAX)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Verified Contract + Roadmap */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="glass-card rounded-3xl p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#10B981]" />
            <h2 className="text-lg font-bold text-white">
              Verified Fuji Deployment
            </h2>
          </div>
          <p className="mt-2 text-xs text-slate-400">
            Every risk pool deposit, policy purchase, and 4x parametric payout is
            publicly auditable on Avalanche Fuji Snowtrace:
          </p>
          <div className="mt-4 rounded-xl border border-white/10 bg-slate-900/80 p-4">
            <div className="text-[11px] text-slate-400">Contract Address</div>
            <div className="mt-1 break-all font-mono text-xs font-semibold text-white">
              {CONTRACT_ADDRESS}
            </div>
            <a
              href={`https://testnet.snowtrace.io/address/${CONTRACT_ADDRESS}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-[#10B981]/35 bg-[#10B981]/15 px-3 py-1.5 text-xs font-semibold text-[#6ee7b7] transition hover:bg-[#10B981]/25"
            >
              <span>Inspect Contract on Snowtrace</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </section>

        <section className="glass-card rounded-3xl p-6">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-[#E84142]" />
            <h2 className="text-lg font-bold text-white">
              Production Expansion Roadmap
            </h2>
          </div>
          <ul className="mt-4 space-y-3 text-xs text-slate-300">
            <li className="rounded-xl border border-white/5 bg-slate-900/60 p-3">
              <strong className="text-white">
                Phase 1 · Avalanche Fuji Pilot:
              </strong>{" "}
              5 high-risk Pakistani cities + live GPS weather risk engine + 4x
              AVAX pool.
            </li>
            <li className="rounded-xl border border-white/5 bg-slate-900/60 p-3">
              <strong className="text-white">
                Phase 2 · Decentralized Oracle Consensus:
              </strong>{" "}
              Chainlink Functions / multi-station weather signatures + USDC
              stablecoin premiums to eliminate token volatility for farmers.
            </li>
            <li className="rounded-xl border border-white/5 bg-slate-900/60 p-3">
              <strong className="text-white">
                Phase 3 · Regional Avalanche Subnet:
              </strong>{" "}
              Dedicated climate reinsurance pools for NGOs, microfinance banks,
              and agri-cooperatives across South Asia &amp; MENA.
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
