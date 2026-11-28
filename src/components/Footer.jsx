import { ExternalLink, Shield } from "lucide-react";
import {
  CONTRACT_ADDRESS,
  CERTIFICATE_CONTRACT_ADDRESS,
} from "../contractConfig";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";
const SNOWTRACE_ADDRESS_URL =
  "https://testnet.snowtrace.io/address/0xf6665cE81C3476BE5A05793758Ca381f76dbB276";
const SNOWTRACE_CERT_URL =
  "https://testnet.snowtrace.io/address/0xB318b3c537FDD89D79AaA1B08Af80A30Ee62446e";

export default function Footer() {
  const isDeployed =
    CONTRACT_ADDRESS &&
    CONTRACT_ADDRESS.toLowerCase() !== ZERO_ADDRESS.toLowerCase();

  const snowtraceUrl = isDeployed
    ? `https://testnet.snowtrace.io/address/${CONTRACT_ADDRESS}`
    : SNOWTRACE_ADDRESS_URL;

  const certUrl = CERTIFICATE_CONTRACT_ADDRESS
    ? `https://testnet.snowtrace.io/address/${CERTIFICATE_CONTRACT_ADDRESS}`
    : SNOWTRACE_CERT_URL;

  return (
    <footer className="border-t border-slate-800/80 bg-[#050A14]/95 py-6 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-400 md:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5 text-center md:text-left">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-[#10B981] ring-1 ring-emerald-500/30">
            <Shield className="h-3.5 w-3.5" />
          </div>
          <span>
            <strong className="text-slate-100">AvaShield Protocol</strong> · Climate
            Protection. Automated. Transparent. Instant. · Avalanche Fuji (43113)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isDeployed ? (
            <>
              <a
                href={snowtraceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1 font-mono text-[11px] font-medium text-[#10B981] transition hover:bg-[#10B981]/20"
              >
                <span>
                  Pool: {CONTRACT_ADDRESS.slice(0, 6)}...
                  {CONTRACT_ADDRESS.slice(-4)}
                </span>
                <ExternalLink className="h-3 w-3" />
              </a>
              {CERTIFICATE_CONTRACT_ADDRESS && (
                <a
                  href={certUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/10 px-2.5 py-1 font-mono text-[11px] font-medium text-sky-300 transition hover:bg-sky-500/20"
                >
                  <span>
                    ERC-721: {CERTIFICATE_CONTRACT_ADDRESS.slice(0, 6)}...
                    {CERTIFICATE_CONTRACT_ADDRESS.slice(-4)}
                  </span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </>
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
