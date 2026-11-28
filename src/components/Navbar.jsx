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
  { id: "marketplace", label: "Marketplace" },
  { id: "dashboard", label: "Dashboard & NFTs" },
  { id: "telemetry", label: "Weather & Pool" },
  { id: "architecture", label: "Security & Docs" },
  { id: "judge", label: "Judge Guide" },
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
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0B0F19]/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <button
          type="button"
          onClick={() => onSelectTab("home")}
          className="flex cursor-pointer items-center gap-3 text-left"
        >
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#E84142] to-[#991b1b] shadow-lg shadow-[#E84142]/30 ring-1 ring-white/20">
            <Shield className="h-5 w-5 text-white" />
          </div>
          <div>
            <span className="text-base font-extrabold tracking-tight text-white">
              AvaShield
            </span>
            <p className="text-[11px] text-slate-400">
              Parametric Climate Protection
            </p>
          </div>
        </button>

        {/* Navigation Tabs */}
        <nav
          aria-label="Primary navigation"
          className="order-3 flex w-full items-center gap-1 overflow-x-auto rounded-xl border border-white/10 bg-slate-900/75 p-1 lg:order-2 lg:w-auto"
        >
          {NAV_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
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

        {/* Right Controls */}
        <div className="order-2 flex flex-wrap items-center gap-2 lg:order-3">
          {/* Sandbox Mode Toggle */}
          <button
            type="button"
            onClick={onToggleSandbox}
            title={
              isContractConfigured
                ? "Toggle Local Demo Sandbox vs Live Avalanche Fuji"
                : "Toggle Interactive Judge Demo Sandbox"
            }
            className={`flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
              sandboxMode
                ? "border-violet-400/45 bg-violet-500/20 text-violet-200"
                : "border-white/10 bg-slate-900/70 text-slate-300 hover:border-white/25"
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5 text-violet-300" />
            <span className="hidden sm:inline">
              {sandboxMode ? "Sandbox: ON" : "Sandbox"}
            </span>
          </button>

          {/* Live Risk Pool Pill */}
          <div className="hidden items-center gap-1.5 rounded-xl border border-white/10 bg-slate-900/75 px-3 py-1.5 xl:flex">
            <span className="h-2 w-2 rounded-full bg-[#10B981] shadow-[0_0_8px_#10B981]" />
            <span className="text-[11px] text-slate-400">Pool:</span>
            <span className="font-mono text-xs font-semibold text-white">
              {Number(poolBalance).toFixed(3)} AVAX
            </span>
          </div>

          {/* Network Badge */}
          <button
            type="button"
            onClick={!isFuji && account ? onSwitchNetwork : undefined}
            title={
              !isFuji && account
                ? "Switch wallet to Avalanche Fuji"
                : "Avalanche Fuji Testnet (43113)"
            }
            className={`hidden items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition md:flex ${
              !account || isFuji
                ? "border-white/10 bg-slate-900/75 text-slate-200"
                : "cursor-pointer border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
            }`}
          >
            {!account || isFuji ? (
              <>
                <Radio className="h-3.5 w-3.5 text-[#E84142]" />
                <span>Fuji</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                <span>Switch Fuji</span>
              </>
            )}
          </button>

          {/* Connect / Switch Wallet */}
          {account ? (
            <button
              type="button"
              onClick={onSwitchAccount}
              disabled={isConnecting}
              title={`Connected via ${walletLabel || "Browser Wallet"} — click to switch account`}
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/15 bg-slate-900/90 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-[#E84142]/60 hover:bg-slate-800 disabled:opacity-60"
            >
              <Wallet className="h-3.5 w-3.5 text-[#E84142]" />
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
              className="flex cursor-pointer items-center gap-2 rounded-xl bg-gradient-to-r from-[#E84142] to-[#c92a2b] px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg shadow-[#E84142]/25 ring-1 ring-white/15 transition hover:brightness-110 disabled:opacity-60"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>{isConnecting ? "Connecting..." : "Connect MetaMask"}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
