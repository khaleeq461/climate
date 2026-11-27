import { ExternalLink, Shield } from "lucide-react";
import { CONTRACT_ADDRESS } from "../contractConfig";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const SNOWTRACE_ADDRESS_URL =
  "https://testnet.snowtrace.io/address/0x0000000000000000000000000000000000000000";

export default function Footer() {
  const isDeployed =
    CONTRACT_ADDRESS &&
    CONTRACT_ADDRESS.toLowerCase() !== ZERO_ADDRESS.toLowerCase();

  const snowtraceUrl = isDeployed
    ? `https://testnet.snowtrace.io/address/${CONTRACT_ADDRESS}`
    : SNOWTRACE_ADDRESS_URL;

  return (
    <footer className="border-t border-white/10 bg-[#0B0F19]/90 py-5 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-xs text-slate-400 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-[#E84142]" />
          <span>
            <strong className="text-slate-200">AvaShield</strong> · Parametric
            Climate Micro-Insurance on Avalanche Fuji C-Chain
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-500">Contract:</span>
          {isDeployed ? (
            <a
              href={snowtraceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1 font-mono text-[11px] font-medium text-[#10B981] transition hover:bg-[#10B981]/20"
            >
              <span>{CONTRACT_ADDRESS}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          ) : (
            <span className="rounded-lg border border-white/10 bg-slate-900/70 px-2.5 py-1 font-mono text-[11px] text-slate-400">
              Pending Fuji Deployment
            </span>
          )}
        </div>
      </div>
    </footer>
  );
}
