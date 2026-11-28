import {
  ArrowRight,
  CheckCircle2,
  Circle,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import {
  CONTRACT_ADDRESS,
  CERTIFICATE_CONTRACT_ADDRESS,
  ORACLE_SIGNER_ADDRESS,
} from "../contractConfig";

export default function JudgeGuideView({
  account,
  chainId,
  walletBalance,
  weatherByCity,
  policies,
  certificates,
  onNavigate,
}) {
  const isFuji = chainId?.toLowerCase() === "0xa869";
  const hasWeather = Object.keys(weatherByCity).length > 0;
  const hasPolicy = policies.length > 0;
  const hasPolicyNft = certificates.some((c) => c.certType === 0);
  const hasClaim = policies.some((p) => p.claimed);
  const hasClaimNft = certificates.some((c) => c.certType === 1);

  const checklist = [
    {
      label: "1. Connect MetaMask wallet",
      done: Boolean(account),
      tab: "marketplace",
    },
    {
      label: "2. Connected to Avalanche Fuji C-Chain (0xA869)",
      done: Boolean(account) && isFuji,
      tab: "marketplace",
    },
    {
      label: "3. Wallet AVAX balance retrieved",
      done: Boolean(account) && Number(walletBalance) >= 0,
      tab: "marketplace",
    },
    {
      label: "4. Real Open-Meteo telemetry loaded (Observed & Forecast)",
      done: hasWeather,
      tab: "telemetry",
    },
    {
      label: "5. Purchase parametric policy (reserves tiered 2.5x–4.0x liquidity)",
      done: hasPolicy,
      tab: "marketplace",
    },
    {
      label: "6. Soulbound ERC-721 Policy NFT minted & verified",
      done: hasPolicyNft,
      tab: "dashboard",
    },
    {
      label: "7. Execute oracle-signed claim (live or controlled simulation)",
      done: hasClaim,
      tab: "dashboard",
    },
    {
      label: "8. Claim Receipt ERC-721 NFT issued post-payout",
      done: hasClaimNft,
      tab: "dashboard",
    },
  ];

  return (
    <div className="space-y-6 pb-6">
      <section className="glass-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#E84142]">
              Technical Judge Demonstration Mode
            </span>
            <h1 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">
              Live Judge Evaluation Walkthrough
            </h1>
            <p className="mt-1 text-xs text-slate-300">
              Follow this live state-aware checklist to test every real smart
              contract, oracle signature, and ERC-721 NFT feature without
              reading source code.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate("marketplace")}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#E84142] px-4 py-2.5 text-xs font-bold text-white hover:brightness-110"
          >
            <span>Start Live Test</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">
          {checklist.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigate(item.tab)}
              className={`flex cursor-pointer items-center justify-between rounded-2xl border p-4 text-left text-xs transition ${
                item.done
                  ? "border-[#10B981]/35 bg-[#10B981]/10 text-emerald-100"
                  : "border-white/10 bg-slate-900/60 text-slate-200 hover:border-white/25"
              }`}
            >
              <div className="flex items-center gap-3">
                {item.done ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[#10B981]" />
                ) : (
                  <Circle className="h-5 w-5 shrink-0 text-slate-500" />
                )}
                <span className="font-semibold">{item.label}</span>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            </button>
          ))}
        </div>
      </section>

      <section className="glass-card rounded-3xl p-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-[#10B981]" />
          <h2 className="text-lg font-bold text-white">
            Judge Verification Links (Avalanche Fuji Testnet)
          </h2>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          <a
            href={`https://testnet.snowtrace.io/address/${CONTRACT_ADDRESS}`}
            target="_blank"
            rel="noopener noreferrer"
            className="glass-card-subtle flex items-center justify-between rounded-xl p-4 text-xs hover:border-[#10B981]/50"
          >
            <div>
              <div className="text-slate-400">AvaShieldV2 Pool</div>
              <div className="mt-1 font-mono font-semibold text-white">
                {CONTRACT_ADDRESS.slice(0, 10)}...{CONTRACT_ADDRESS.slice(-6)}
              </div>
            </div>
            <ExternalLink className="h-4 w-4 text-[#10B981]" />
          </a>

          <a
            href={`https://testnet.snowtrace.io/address/${CERTIFICATE_CONTRACT_ADDRESS}`}
            target="_blank"
            rel="noopener noreferrer"
            className="glass-card-subtle flex items-center justify-between rounded-xl p-4 text-xs hover:border-sky-400/50"
          >
            <div>
              <div className="text-slate-400">AvaShieldCertificate ERC-721</div>
              <div className="mt-1 font-mono font-semibold text-white">
                {CERTIFICATE_CONTRACT_ADDRESS.slice(0, 10)}...
                {CERTIFICATE_CONTRACT_ADDRESS.slice(-6)}
              </div>
            </div>
            <ExternalLink className="h-4 w-4 text-sky-400" />
          </a>

          <div className="glass-card-subtle rounded-xl p-4 text-xs">
            <div className="text-slate-400">Authorized Oracle Signer</div>
            <div className="mt-1 font-mono font-semibold text-amber-300">
              {ORACLE_SIGNER_ADDRESS.slice(0, 10)}...
              {ORACLE_SIGNER_ADDRESS.slice(-6)}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
