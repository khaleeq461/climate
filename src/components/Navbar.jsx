import {
  Shield,
  Wallet,
  Radio,
  AlertTriangle,
  FlaskConical,
  RefreshCw,
} from "lucide-react";

const NAV_TABS = [
  { id: "home", label: "Overview" },
  { id: "app", label: "Live App" },
  { id: "architecture", label: "Architecture" },
];

export default function Navbar({
  activeTab,
  onSelectTab,
  account,
  walletBalance,
  walletLabel,
  chainId,
  poolBalance,
  isConnecting,
  sandboxMode,
  isContractConfigured,
  onToggleSandbox,
  onConnectWallet,
  onSwitchAccount,
  onSwitchNetwork,
}) {
  const isFuji = chainId?.toLowerCase() === "0xa869";

  const formatAddress = (addr) =>
    addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : "";

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B0F19]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand Logo + Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-5">
          <button
            type="button"
            onClick={() => onSelectTab("home")}
            className="flex cursor-pointer items-center gap-3 text-left"
          >
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#E84142] to-[#991b1b] shadow-lg shadow-[#E84142]/30 ring-1 ring-white/20">
              <Shield className="h-5 w-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold tracking-tight text-white">
                  AvaShield
                </span>
                <span className="rounded-full border border-[#E84142]/35 bg-[#E84142]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#ff7677]">
                  Pakistan
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Parametric Climate Micro-Insurance
              </p>
            </div>
          </button>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-1 rounded-xl border border-white/10 bg-slate-900/75 p-1"
          >
            {NAV_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-[#E84142] text-white shadow-sm shadow-[#E84142]/30"
                      : "text-slate-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Sandbox Mode Toggle */}
          <button
            type="button"
            onClick={onToggleSandbox}
            title={
              isContractConfigured
                ? "Switch between Live Avalanche Fuji contract and Interactive Judge Demo Sandbox"
                : "Toggle Interactive Judge Demo Sandbox while contract awaits Fuji deployment"
            }
            className={`flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              sandboxMode
                ? "border-violet-400/45 bg-violet-500/20 text-violet-200 shadow-sm shadow-violet-500/15"
                : "border-white/10 bg-slate-900/70 text-slate-300 hover:border-white/25"
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5 text-violet-300" />
            <span>{sandboxMode ? "Demo Sandbox: ON" : "Demo Sandbox"}</span>
          </button>

          {/* Live Risk Pool Pill */}
          <div className="hidden items-center gap-2 rounded-xl border border-white/10 bg-slate-900/75 px-3.5 py-2 xl:flex">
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
                ? "Click to switch wallet to Avalanche Fuji"
                : "Avalanche Fuji Testnet (43113)"
            }
            className={`hidden items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition sm:flex ${
              !account || isFuji
                ? "border-white/10 bg-slate-900/75 text-slate-200"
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

          {/* Connect / Switch Wallet Button */}
          {account ? (
            <button
              type="button"
              onClick={onSwitchAccount}
              disabled={isConnecting}
              title={`Connected via ${walletLabel || "Browser Wallet"} — click to switch account`}
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-slate-900/90 px-3.5 py-2 text-xs font-semibold text-white transition hover:border-[#E84142]/60 hover:bg-slate-800 disabled:opacity-60"
            >
              <Wallet className="h-4 w-4 text-[#E84142]" />
              <span className="font-mono">{formatAddress(account)}</span>
              <span
                className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                  Number(walletBalance) > 0
                    ? "bg-[#10B981]/20 text-[#6ee7b7]"
                    : "bg-amber-500/20 text-amber-300"
                }`}
              >
                {Number(walletBalance || 0).toFixed(3)} AVAX
              </span>
              <RefreshCw className="h-3 w-3 text-slate-400" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onConnectWallet}
              disabled={isConnecting}
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#E84142] to-[#c92a2b] px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-[#E84142]/25 ring-1 ring-white/15 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Wallet className="h-4 w-4" />
              <span>{isConnecting ? "Connecting..." : "Connect MetaMask"}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
