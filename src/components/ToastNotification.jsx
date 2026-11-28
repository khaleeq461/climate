import {
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  X,
  FlaskConical,
  Loader2,
} from "lucide-react";

export default function ToastNotification({ toast, onDismiss }) {
  if (!toast) return null;

  const isError = toast.type === "error";
  const isPending = toast.type === "pending";

  const borderClass = isError
    ? "border-[#E84142]/50 bg-[#1a1016]/95"
    : isPending
      ? "border-sky-400/50 bg-[#081529]/95"
      : "border-[#10B981]/50 bg-[#0b1f1a]/95";

  return (
    <div className="fixed right-4 bottom-4 z-50 max-w-md animate-[fadeIn_0.2s_ease-out]">
      <div className={`glass-card flex items-start gap-3 rounded-2xl border p-4 shadow-2xl ${borderClass}`}>
        {isError ? (
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#E84142]" />
        ) : isPending ? (
          <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-sky-400" />
        ) : (
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#10B981]" />
        )}

        <div className="min-w-0 flex-1 text-sm">
          <p className="font-semibold text-white">{toast.title}</p>
          {toast.message && (
            <p className="mt-0.5 text-xs text-slate-300">{toast.message}</p>
          )}
          {toast.txHash && (
            <a
              href={`https://testnet.snowtrace.io/tx/${toast.txHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`mt-2 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                isPending
                  ? "bg-sky-500/20 text-sky-300 hover:bg-sky-500/30"
                  : "bg-[#10B981]/20 text-[#10B981] hover:bg-[#10B981]/30"
              }`}
            >
              <span>
                {isPending ? "Track Pending Tx on Snowtrace" : "View on Snowtrace"} ↗
              </span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
          {toast.isSandbox && !toast.txHash && (
            <div className="mt-2 inline-flex items-center gap-1 rounded-lg bg-violet-500/20 px-2.5 py-1 text-[11px] font-semibold text-violet-200">
              <FlaskConical className="h-3 w-3" />
              <span>Executed in Interactive Demo Sandbox</span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="cursor-pointer rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
          aria-label="Close notification"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
