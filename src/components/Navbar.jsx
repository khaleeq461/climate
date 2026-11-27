import { Shield, Wallet, Radio, AlertTriangle } from "lucide-react";

export default function Navbar({
  account,
  chainId,
  poolBalance,
  isConnecting,
  onConnectWallet,
  onSwitchNetwork,
}) {
  const isFuji = chainId?.toLowerCase() === "0xa869";

  const formatAddress = (addr) =>
    addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : "";

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B0F19]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#E84142] to-[#b91c1c] shadow-lg shadow-[#E84142]/25">
            <Shield className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-white">
                AvaShield
              </span>
              <span className="rounded-full border border-[#E84142]/30 bg-[#E84142]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#E84142]">
                Pakistan
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Parametric Climate Micro-Insurance
            </p>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Live Risk Pool Pill */}
          <div className="hidden items-center gap-2 rounded-xl border border-white/10 bg-slate-900/70 px-3.5 py-2 sm:flex">
            <span className="h-2 w-2 rounded-full bg-[#10B981] shadow-[0_0_8px_#10B981]" />
            <span className="text-xs text-slate-400">Risk Pool:</span>
            <span className="font-mono text-xs font-semibold text-white">
              {Number(poolBalance).toFixed(4)} AVAX
            </span>
          </div>

          {/* Network Badge */}
          <button
            type="button"
            onClick={!isFuji && account ? onSwitchNetwork : undefined}
            title={
              !isFuji && account
                ? "Click to switch MetaMask to Avalanche Fuji"
                : "Avalanche Fuji Testnet (43113)"
            }
            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition ${
              !account || isFuji
                ? "border-white/10 bg-slate-900/70 text-slate-200"
                : "cursor-pointer border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
            }`}
          >
            {!account || isFuji ? (
              <>
                <Radio className="h-3.5 w-3.5 text-[#E84142]" />
                <span>Avalanche Fuji</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                <span>Switch to Avalanche Fuji</span>
              </>
            )}
          </button>

          {/* Connect Wallet Button */}
          <button
            type="button"
            onClick={onConnectWallet}
            disabled={isConnecting}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#E84142] to-[#d62f30] px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-[#E84142]/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Wallet className="h-4 w-4" />
            {isConnecting ? (
              <span>Connecting...</span>
            ) : account ? (
              <span className="font-mono text-xs">{formatAddress(account)}</span>
            ) : (
              <span>Connect Wallet</span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
