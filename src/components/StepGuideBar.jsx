import { CheckCircle2 } from "lucide-react";

export default function StepGuideBar({
  hasWallet,
  hasLocationOrWeather,
  hasPolicy,
  hasSettledPolicy,
  sandboxMode,
}) {
  const walletReady = hasWallet || sandboxMode;
  const steps = [
    {
      num: "01",
      title: sandboxMode ? "Sandbox Ready" : "Connect MetaMask",
      done: walletReady,
    },
    {
      num: "02",
      title: "Detect Location & Weather",
      done: hasLocationOrWeather,
    },
    {
      num: "03",
      title: "Buy 4x Micro-Policy",
      done: hasPolicy,
    },
    {
      num: "04",
      title: "Simulate / Claim Payout",
      done: hasSettledPolicy,
    },
  ];

  const activeIdx = steps.findIndex((s) => !s.done);

  return (
    <div className="glass-card-subtle rounded-2xl p-3.5">
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {steps.map((step, idx) => {
          const isCurrent = idx === activeIdx;
          return (
            <div
              key={step.num}
              className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs transition ${
                step.done
                  ? "border-[#10B981]/35 bg-[#10B981]/10 text-emerald-100"
                  : isCurrent
                    ? "border-[#E84142]/50 bg-[#E84142]/12 text-white"
                    : "border-white/5 bg-slate-900/50 text-slate-400"
              }`}
            >
              {step.done ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
              ) : (
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                    isCurrent
                      ? "bg-[#E84142] text-white"
                      : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {step.num}
                </span>
              )}
              <span className="truncate font-semibold">{step.title}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
