import { useState } from "react";
import {
  Shield,
  Wallet,
  Radio,
  AlertTriangle,
  FlaskConical,
  RefreshCw,
  Compass,
  Menu,
  X,
  LogOut,
  ExternalLink,
  ChevronDown,
} from "lucide-react";

const NAV_TABS = [
  { id: "home", label: "Home" },
  { id: "telemetry", label: "Climate Intel" },
  { id: "marketplace", label: "Protect Yourself" },
  { id: "dashboard", label: "Dashboard" },
  { id: "pool", label: "Risk Pool" },
  { id: "architecture", label: "Transparency" },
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
  onDisconnectWallet,
  onSwitchAccount,
  onSwitchNetwork,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [walletMenuOpen, setWalletMenuOpen] = useState(false);
  const isFuji = !chainId || chainId.toLowerCase() === "0xa869";

  const formatAddress = (addr) =>
    addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : "";

  const handleSelectNav = (id) => {
    setMobileMenuOpen(false);
    setWalletMenuOpen(false);
    onSelectTab(id);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#050A14]/92 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand Identity */}
        <button
          type="button"
          onClick={() => handleSelectNav("home")}
          className="flex cursor-pointer items-center gap-3 text-left"
        >
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 shadow-lg shadow-emerald-500/20 ring-1 ring-white/20">
            <Shield className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-extrabold tracking-tight text-white">
                AvaShield
              </span>
              <span className="hidden rounded border border-emerald-400/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase text-emerald-300 sm:inline">
                V2
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Climate Risk Infrastructure
            </p>
          </div>
        </button>

        {/* Desktop Primary Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 rounded-xl border border-slate-800 bg-[#0B1324]/90 p-1 lg:flex"
        >
          {NAV_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectNav(tab.id)}
                className={`cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-emerald-500 text-slate-950 shadow-sm shadow-emerald-500/30"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {/* Live Risk Pool Metric Pill */}
          <button
            type="button"
            onClick={() => handleSelectNav("pool")}
            className="hidden cursor-pointer items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0B1324]/85 px-2.5 py-1.5 text-xs transition hover:border-emerald-500/40 xl:flex"
          >
            <span className="h-2 w-2 rounded-full bg-[#10B981] shadow-[0_0_8px_#10B981]" />
            <span className="text-[11px] text-slate-400">Pool:</span>
            <span className="font-mono font-semibold text-white">
              {Number(poolBalance).toFixed(3)} AVAX
            </span>
          </button>

          {/* Compact Judge Walkthrough Trigger */}
          <button
            type="button"
            onClick={() => handleSelectNav("judge")}
            title="Open Judge Evaluation Walkthrough"
            className={`hidden cursor-pointer items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition sm:flex ${
              activeTab === "judge"
                ? "border-sky-400/50 bg-sky-500/20 text-sky-200"
                : "border-slate-800 bg-[#0B1324]/80 text-slate-300 hover:border-slate-700 hover:text-white"
            }`}
          >
            <Compass className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden xl:inline">Judge Guide</span>
          </button>

          {/* Sandbox Mode Toggle */}
          <button
            type="button"
            onClick={onToggleSandbox}
            title={
              isContractConfigured
                ? "Toggle Local Demo Sandbox vs Live Avalanche Fuji"
                : "Toggle Interactive Sandbox"
            }
            className={`flex cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
              sandboxMode
                ? "border-violet-400/45 bg-violet-500/20 text-violet-200"
                : "border-slate-800 bg-[#0B1324]/80 text-slate-300 hover:border-slate-700"
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5 text-violet-300" />
            <span className="hidden md:inline">
              {sandboxMode ? "Sandbox: ON" : "Sandbox"}
            </span>
          </button>

          {/* Network Pill */}
          <button
            type="button"
            onClick={!isFuji && account ? onSwitchNetwork : undefined}
            title={
              !isFuji && account
                ? "Incorrect network — Click to switch to Avalanche Fuji (43113)"
                : "Avalanche Fuji Testnet (43113)"
            }
            className={`hidden items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition md:flex ${
              isFuji
                ? "border-slate-800 bg-[#0B1324]/80 text-slate-200"
                : "cursor-pointer border-amber-500/50 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30"
            }`}
          >
            {isFuji ? (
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

          {/* Connect / Connected Wallet Dropdown */}
          {account ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setWalletMenuOpen((prev) => !prev)}
                disabled={isConnecting}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-[#0B1324] px-2.5 py-1.5 text-xs font-semibold text-white transition hover:border-emerald-500/60 hover:bg-slate-900 disabled:opacity-60 sm:px-3"
              >
                <Wallet className="h-3.5 w-3.5 text-[#10B981]" />
                <span className="font-mono">{formatAddress(account)}</span>
                <span
                  className={`hidden rounded-md px-1.5 py-0.5 font-mono text-[10px] sm:inline ${
                    Number(walletBalance) > 0
                      ? "bg-[#10B981]/20 text-[#6ee7b7]"
                      : "bg-amber-500/20 text-amber-300"
                  }`}
                >
                  {Number(walletBalance || 0).toFixed(3)} AVAX
                </span>
                <ChevronDown className="h-3 w-3 text-slate-400" />
              </button>

              {walletMenuOpen && (
                <div className="glass-card absolute right-0 mt-2 w-64 rounded-2xl border border-slate-700 p-3 text-xs shadow-2xl">
                  <div className="border-b border-slate-800 pb-2.5">
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>{walletLabel || "Connected Wallet"}</span>
                      <span
                        className={`font-semibold ${
                          isFuji ? "text-[#10B981]" : "text-amber-300"
                        }`}
                      >
                        {isFuji ? "Avalanche Fuji" : `Chain ${chainId}`}
                      </span>
                    </div>
                    <div className="mt-1 break-all font-mono text-[11px] text-white">
                      {account}
                    </div>
                    <div className="mt-1 font-mono text-xs font-bold text-[#10B981]">
                      {Number(walletBalance || 0).toFixed(4)} AVAX
                    </div>
                  </div>

                  <div className="mt-2 space-y-1">
                    {!isFuji && (
                      <button
                        type="button"
                        onClick={() => {
                          setWalletMenuOpen(false);
                          onSwitchNetwork();
                        }}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-lg bg-amber-500/15 px-2.5 py-1.5 font-semibold text-amber-200 hover:bg-amber-500/25"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>Switch to Avalanche Fuji</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setWalletMenuOpen(false);
                        onSwitchAccount();
                      }}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-slate-200 hover:bg-white/5"
                    >
                      <RefreshCw className="h-3.5 w-3.5 text-sky-400" />
                      <span>Switch Wallet Account</span>
                    </button>

                    <a
                      href={`https://testnet.snowtrace.io/address/${account}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setWalletMenuOpen(false)}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-slate-200 hover:bg-white/5"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-[#10B981]" />
                      <span>View Wallet on Snowtrace</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        setWalletMenuOpen(false);
                        onDisconnectWallet();
                      }}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 font-semibold text-rose-300 hover:bg-rose-500/15"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Disconnect Wallet</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onConnectWallet}
              disabled={isConnecting}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:opacity-60 sm:px-3.5"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {isConnecting ? "Connecting..." : "Connect MetaMask"}
              </span>
              <span className="sm:hidden">
                {isConnecting ? "..." : "Connect"}
              </span>
            </button>
          )}

          {/* Mobile / Tablet Drawer Toggle */}
          <button
            type="button"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="flex cursor-pointer items-center justify-center rounded-xl border border-slate-800 bg-[#0B1324] p-2 text-slate-200 hover:border-slate-700 lg:hidden"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile & Tablet Nav Drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-slate-800/80 bg-[#070D1B] px-4 py-3 lg:hidden">
          <nav
            aria-label="Mobile navigation"
            className="grid grid-cols-2 gap-2 sm:grid-cols-3"
          >
            {NAV_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectNav(tab.id)}
                  className={`cursor-pointer rounded-xl px-3 py-2 text-left text-xs font-semibold transition ${
                    active
                      ? "bg-emerald-500 text-slate-950"
                      : "border border-slate-800 bg-[#0B1324] text-slate-200 hover:border-slate-700"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleSelectNav("judge")}
              className={`cursor-pointer rounded-xl px-3 py-2 text-left text-xs font-semibold transition sm:col-span-3 ${
                activeTab === "judge"
                  ? "bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/50"
                  : "border border-slate-800 bg-[#0B1324] text-sky-300"
              }`}
            >
              Judge Walkthrough
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
