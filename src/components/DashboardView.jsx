import { useEffect, useState } from "react";
import {
  Award,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  FlaskConical,
  History,
  Info,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  UploadCloud,
  X,
} from "lucide-react";
import {
  CONTRACT_ADDRESS,
  CERTIFICATE_CONTRACT_ADDRESS,
} from "../contractConfig";

function formatDateTime(unixSec) {
  if (!unixSec) return "--";
  return new Date(unixSec * 1000).toLocaleString();
}

function decodeTokenUriMetadata(cert) {
  if (cert?.resolvedMetadata && typeof cert.resolvedMetadata === "object") {
    return cert.resolvedMetadata;
  }
  const tokenUri = cert?.tokenUri;
  if (!tokenUri || typeof tokenUri !== "string") return null;
  if (tokenUri.startsWith("data:application/json;base64,")) {
    try {
      const b64 = tokenUri.replace("data:application/json;base64,", "");
      return JSON.parse(atob(b64));
    } catch {
      return null;
    }
  }
  return null;
}

export default function DashboardView({
  account,
  sandboxMode,
  policies,
  certificates,
  onChainEvents,
  weatherByCity,
  weatherLoading,
  triggeringPolicyId,
  expiringPolicyId,
  pinningTokenId,
  onClaimWithOracle,
  onExpirePolicy,
  onPinCertificateToIpfs,
  onGoToMarketplace,
}) {
  const [subTab, setSubTab] = useState("policies");
  const [policyFilter, setPolicyFilter] = useState("all");
  const [selectedPolicy, setSelectedPolicy] = useState(null);
  const [expandedCertId, setExpandedCertId] = useState(null);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    const id = setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 30000);
    return () => clearInterval(id);
  }, []);

  const getHazardUnit = (hazardType) =>
    hazardType?.toLowerCase().includes("rain") ? "mm" : "°C";

  const isPolicyExpired = (p) =>
    Boolean(p.expired || (p.active && p.expiresAt > 0 && nowSec > p.expiresAt));

  const activePoliciesList = policies.filter(
    (p) => p.active && !p.claimed && !isPolicyExpired(p)
  );
  const expiredPoliciesList = policies.filter((p) => !p.claimed && isPolicyExpired(p));
  const claimedPoliciesList = policies.filter((p) => p.claimed);

  const filteredPolicies =
    policyFilter === "active"
      ? activePoliciesList
      : policyFilter === "expired"
        ? expiredPoliciesList
        : policyFilter === "claimed"
          ? claimedPoliciesList
          : policies;

  const claimEvents = onChainEvents.filter((e) => e.type === "PayoutExecuted");
  const activeCount = activePoliciesList.length;
  const activeCoverTotal = activePoliciesList.reduce(
    (sum, p) => sum + (Number(p.payoutAmount) || 0),
    0
  );
  const claimedTotal = claimedPoliciesList.reduce(
    (sum, p) => sum + (Number(p.payoutAmount) || 0),
    0
  );

  return (
    <div className="animate-fade-up space-y-6">
      {/* Sub-navigation + Summary KPIs */}
      <div className="glass-card rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-extrabold text-white sm:text-2xl">
              Policyholder Dashboard &amp; NFT Gallery
            </h1>
            <p className="mt-0.5 text-xs text-slate-400">
              Inspect on-chain policies, check trigger eligibility, claim
              payouts, and verify ERC-721 certificates.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-[#070D1B] p-1">
            {[
              { id: "policies", label: `My Policies (${policies.length})` },
              { id: "nfts", label: `NFT Certificates (${certificates.length})` },
              { id: "claims", label: `Claims (${claimEvents.length})` },
              { id: "txs", label: `Transactions (${onChainEvents.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  subTab === tab.id
                    ? "bg-emerald-500 text-slate-950"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="glass-card-subtle rounded-2xl p-3.5">
            <div className="text-[11px] text-slate-400">Active Policies</div>
            <div className="mt-1 font-mono text-lg font-bold text-white">
              {activeCount}
            </div>
          </div>
          <div className="glass-card-subtle rounded-2xl p-3.5">
            <div className="text-[11px] text-slate-400">Protected Cover</div>
            <div className="mt-1 font-mono text-lg font-bold text-[#10B981]">
              {activeCoverTotal.toFixed(4)} AVAX
            </div>
          </div>
          <div className="glass-card-subtle rounded-2xl p-3.5">
            <div className="text-[11px] text-slate-400">Settled Payouts</div>
            <div className="mt-1 font-mono text-lg font-bold text-sky-300">
              {claimedTotal.toFixed(4)} AVAX
            </div>
          </div>
          <div className="glass-card-subtle rounded-2xl p-3.5">
            <div className="text-[11px] text-slate-400">ERC-721 Owned</div>
            <div className="mt-1 font-mono text-lg font-bold text-amber-300">
              {certificates.length} NFTs
            </div>
          </div>
        </div>
      </div>

      {/* SubTab 1: Policies */}
      {subTab === "policies" && (
        <div className="glass-card rounded-2xl p-6">
          {!account && !sandboxMode ? (
            <div className="rounded-xl border border-dashed border-slate-700 bg-[#070D1B] p-10 text-center">
              <p className="text-sm font-semibold text-slate-200">
                Connect your MetaMask wallet to inspect your on-chain policies
                and ERC-721 certificates.
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Or click <strong>Sandbox</strong> in the header to test the full
                flow locally.
              </p>
            </div>
          ) : policies.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-700 bg-[#070D1B] p-10 text-center">
              <p className="text-sm font-semibold text-slate-200">
                No policies found for this wallet yet.
              </p>
              <button
                type="button"
                onClick={onGoToMarketplace}
                className="mt-4 cursor-pointer rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:brightness-110"
              >
                Protect Yourself Now
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Filter Active / Expired / Paid Out Policies */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <span className="text-xs font-semibold text-slate-300">
                  Policy Lifecycle Filter
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: "all", label: `All (${policies.length})` },
                    { id: "active", label: `Active (${activePoliciesList.length})` },
                    { id: "expired", label: `Expired (${expiredPoliciesList.length})` },
                    { id: "claimed", label: `Paid Out (${claimedPoliciesList.length})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setPolicyFilter(f.id)}
                      className={`cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        policyFilter === f.id
                          ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-500/40"
                          : "bg-slate-900/70 text-slate-400 hover:text-white"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredPolicies.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-800 bg-[#070D1B] p-6 text-center text-xs text-slate-400">
                  No policies match the selected status filter.
                </div>
              ) : (
                filteredPolicies.map((policy) => {
                const unit = getHazardUnit(policy.hazardType);
                const isRain = unit === "mm";
                const w = weatherByCity[policy.city];
                const liveReading = w
                  ? isRain
                    ? (w.precipitation24h ?? w.precipitation)
                    : w.temperature
                  : null;
                const thresholdNum = Number(policy.threshold) || 1;
                const isBreached =
                  liveReading !== null && liveReading >= thresholdNum;
                const isExpiredByClock =
                  policy.expiresAt > 0 && nowSec > policy.expiresAt;
                const isExpired = policy.expired || (policy.active && isExpiredByClock);
                const proximityPct =
                  liveReading !== null
                    ? Math.max(
                        0,
                        Math.min(
                          100,
                          Math.round((liveReading / thresholdNum) * 100)
                        )
                      )
                    : 0;
                const isTriggering = triggeringPolicyId === policy.id;
                const isExpiring = expiringPolicyId === policy.id;

                return (
                  <div
                    key={policy.id}
                    className="glass-card-subtle rounded-2xl p-5 transition hover:border-white/20"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-xs font-bold text-slate-200">
                            Policy #{policy.id}
                          </span>
                          <h3 className="text-base font-bold text-white">
                            {policy.city}
                          </h3>
                          <span className="text-xs text-slate-400">
                            · {policy.hazardType}
                          </span>
                          {policy.policyNftId > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-sky-400/30 bg-sky-500/10 px-2 py-0.5 font-mono text-[10px] text-sky-200">
                              <Lock className="h-3 w-3" />
                              Policy NFT #{policy.policyNftId}
                            </span>
                          )}
                          {policy.claimNftId > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#10B981]/30 bg-[#10B981]/10 px-2 py-0.5 font-mono text-[10px] text-[#6ee7b7]">
                              <Award className="h-3 w-3" />
                              Receipt NFT #{policy.claimNftId}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400">
                          <Clock className="h-3 w-3" />
                          <span>
                            Expires:{" "}
                            {policy.expiresAt
                              ? formatDateTime(policy.expiresAt)
                              : "30d window"}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedPolicy(policy)}
                          className="cursor-pointer rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10"
                        >
                          Details
                        </button>

                        {policy.claimed ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/35 bg-[#10B981]/15 px-3 py-1 text-xs font-semibold text-[#10B981]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Paid Out
                          </span>
                        ) : isExpired ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-500/40 bg-slate-700/30 px-3 py-1 text-xs font-semibold text-slate-300">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            Expired
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                            Active
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-xl bg-slate-900/75 p-3">
                        <div className="text-[11px] text-slate-400">
                          Threshold
                        </div>
                        <div className="mt-0.5 font-mono text-sm font-semibold text-white">
                          ≥ {policy.threshold} {unit}
                        </div>
                      </div>

                      <div className="rounded-xl bg-slate-900/75 p-3">
                        <div className="text-[11px] text-slate-400">
                          Observed Weather
                        </div>
                        <div
                          className={`mt-0.5 font-mono text-sm font-semibold ${
                            isBreached ? "text-[#E84142]" : "text-sky-300"
                          }`}
                        >
                          {liveReading !== null
                            ? `${liveReading} ${unit}`
                            : weatherLoading
                              ? "Loading..."
                              : "Unavailable"}
                        </div>
                      </div>

                      <div className="rounded-xl bg-slate-900/75 p-3">
                        <div className="text-[11px] text-slate-400">
                          Reserved Payout (
                          {Number(policy.premium) > 0
                            ? `${(Number(policy.payoutAmount) / Number(policy.premium)).toFixed(1)}x`
                            : "Cover"}
                          )
                        </div>
                        <div className="mt-0.5 font-mono text-sm font-semibold text-[#10B981]">
                          {Number(policy.payoutAmount).toFixed(3)} AVAX
                        </div>
                      </div>

                      <div className="rounded-xl bg-slate-900/75 p-3">
                        <div className="text-[11px] text-slate-400">
                          Premium Paid
                        </div>
                        <div className="mt-0.5 font-mono text-sm font-semibold text-slate-200">
                          {Number(policy.premium).toFixed(3)} AVAX
                        </div>
                      </div>
                    </div>

                    {/* Proximity Bar */}
                    <div className="mt-3">
                      <div className="mb-1 flex items-center justify-between text-[11px]">
                        <span className="text-slate-400">
                          Threshold Proximity (Observed vs Trigger)
                        </span>
                        <span className="font-mono font-semibold text-slate-200">
                          {liveReading !== null ? `${proximityPct}%` : "--"}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            isBreached
                              ? "bg-[#E84142]"
                              : proximityPct >= 80
                                ? "bg-amber-400"
                                : "bg-gradient-to-r from-[#10B981] to-sky-400"
                          }`}
                          style={{ width: `${proximityPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Claim Eligibility Conditions & Action Bar */}
                    {policy.active && !policy.claimed && (
                      <div className="mt-4 space-y-3 border-t border-slate-800 pt-3.5">
                        <div className="grid grid-cols-2 gap-2 text-[10px] sm:grid-cols-4">
                          <div className="rounded-lg bg-[#050A14] px-2.5 py-1.5">
                            <span className="text-slate-400">Owner Match:</span>{" "}
                            <strong className="text-[#10B981]">
                              {sandboxMode ||
                              policy.holder?.toLowerCase() === account?.toLowerCase()
                                ? "Verified"
                                : "Mismatch"}
                            </strong>
                          </div>
                          <div className="rounded-lg bg-[#050A14] px-2.5 py-1.5">
                            <span className="text-slate-400">Time Window:</span>{" "}
                            <strong
                              className={
                                isExpiredByClock ? "text-amber-300" : "text-[#10B981]"
                              }
                            >
                              {isExpiredByClock ? "Expired" : "Active"}
                            </strong>
                          </div>
                          <div className="rounded-lg bg-[#050A14] px-2.5 py-1.5">
                            <span className="text-slate-400">Live Trigger:</span>{" "}
                            <strong
                              className={
                                isBreached ? "text-[#10B981]" : "text-slate-300"
                              }
                            >
                              {isBreached ? "Eligible Now" : "Not Breached"}
                            </strong>
                          </div>
                          <div className="rounded-lg bg-[#050A14] px-2.5 py-1.5">
                            <span className="text-slate-400">Oracle Path:</span>{" "}
                            <strong className="text-sky-300">/api/oracle-attest</strong>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          {isExpiredByClock ? (
                            <>
                              <span className="text-xs text-amber-300">
                                Policy window ended—release reserved pool
                                liquidity.
                              </span>
                              <button
                                type="button"
                                onClick={() => onExpirePolicy(policy)}
                                disabled={isExpiring}
                                className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/25 disabled:opacity-60"
                              >
                                {isExpiring && (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                )}
                                <span>
                                  {isExpiring
                                    ? "Confirming Release..."
                                    : "Release Expired Liability"}
                                </span>
                              </button>
                            </>
                          ) : (
                            <>
                              <span className="text-[11px] text-slate-400">
                                {isBreached
                                  ? "Verified Open-Meteo reading breaches threshold — eligible for live oracle settlement."
                                  : "Live weather below trigger. Judges can run a TEST SIMULATION (stamped synthetic on-chain):"}
                              </span>

                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => onClaimWithOracle(policy, "live")}
                                  disabled={isTriggering}
                                  className={`flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition disabled:opacity-50 ${
                                    isBreached
                                      ? "bg-[#10B981] text-slate-950 hover:brightness-110"
                                      : "border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
                                  }`}
                                >
                                  {isTriggering ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <ShieldCheck className="h-3.5 w-3.5" />
                                  )}
                                  <span>
                                    {isTriggering
                                      ? "Attesting & Confirming..."
                                      : "Claim via Live Oracle"}
                                  </span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    onClaimWithOracle(policy, "simulate")
                                  }
                                  disabled={isTriggering}
                                  className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/30 disabled:opacity-60"
                                >
                                  {isTriggering ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-300" />
                                  ) : (
                                    <FlaskConical className="h-3.5 w-3.5 text-amber-300" />
                                  )}
                                  <span>
                                    {isTriggering
                                      ? "Processing..."
                                      : `TEST SIMULATION (+10 ${unit})`}
                                  </span>
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
            </div>
          )}
        </div>
      )}

      {/* SubTab 2: NFT Certificate Gallery */}
      {subTab === "nfts" && (
        <div className="glass-card rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-[#10B981]" />
                <h2 className="text-lg font-bold text-white">
                  AvaShield Climate Protection NFTs (ERC-721)
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                Non-transferable Policy Certificates &amp; verifiable Claim
                Receipts stored on{" "}
                <code className="font-mono text-sky-300">
                  {CERTIFICATE_CONTRACT_ADDRESS}
                </code>
                .
              </p>
            </div>
            {CERTIFICATE_CONTRACT_ADDRESS && (
              <a
                href={`https://testnet.snowtrace.io/address/${CERTIFICATE_CONTRACT_ADDRESS}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
              >
                <span>View ERC-721 on Snowtrace</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {certificates.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-white/15 bg-slate-900/40 p-10 text-center">
              <p className="text-sm font-semibold text-slate-200">
                No AvaShield NFT certificates owned by this wallet yet.
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Purchasing a policy automatically mints a soulbound Policy NFT;
                settling an eligible claim mints a Claim Receipt NFT.
              </p>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
              {certificates.map((cert) => {
                const decoded = decodeTokenUriMetadata(cert);
                const isClaim = cert.certType === 1;
                const isIpfs = cert.tokenUri?.startsWith("ipfs://");
                const isPinning = pinningTokenId === cert.tokenId;
                const isExpanded = expandedCertId === cert.tokenId;
                const policyStatus =
                  cert.policyStatus || (isClaim ? "Claimed" : "Active");
                const ipfsGatewayUrl = isIpfs
                  ? `https://gateway.pinata.cloud/ipfs/${cert.tokenUri.replace("ipfs://", "")}`
                  : "";

                return (
                  <div
                    key={cert.tokenId}
                    className="glass-card-subtle overflow-hidden rounded-2xl border border-white/10"
                  >
                    {decoded?.image ? (
                      <div className="border-b border-white/10 bg-[#070B14] p-3">
                        <img
                          src={decoded.image}
                          alt={decoded.name || `Certificate #${cert.tokenId}`}
                          className="h-auto w-full rounded-xl"
                        />
                      </div>
                    ) : null}

                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                                isClaim
                                  ? "bg-[#10B981]/20 text-[#6ee7b7]"
                                  : "bg-[#E84142]/20 text-[#fda4af]"
                              }`}
                            >
                              {isClaim ? "Claim Receipt NFT" : "Policy NFT"}
                            </span>
                            {(cert.verifiedOnChain || sandboxMode) && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-sky-200">
                                <CheckCircle2 className="h-2.5 w-2.5" />
                                {sandboxMode ? "Sandbox Cert" : "Verified ERC-721"}
                              </span>
                            )}
                            {isClaim && cert.isSimulated && (
                              <span className="rounded-md border border-amber-400/40 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-200">
                                TEST SIMULATION
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1.5 text-base font-bold text-white">
                            {decoded?.name || `Certificate #${cert.tokenId}`}
                          </h3>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {cert.hazardType} (≥ {cert.threshold}
                            {getHazardUnit(cert.hazardType)}) · {cert.city}
                          </p>
                        </div>
                        <span className="rounded-md bg-white/5 px-2 py-1 font-mono text-xs text-slate-200">
                          Token #{cert.tokenId}
                        </span>
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-lg bg-slate-900/75 p-2">
                          <span className="text-[10px] text-slate-400">
                            Policy ID &amp; Status
                          </span>
                          <div className="font-mono font-semibold text-white">
                            #{cert.policyId} ·{" "}
                            <span
                              className={
                                policyStatus === "Claimed"
                                  ? "text-sky-300"
                                  : policyStatus === "Expired"
                                    ? "text-amber-300"
                                    : "text-[#10B981]"
                              }
                            >
                              {policyStatus}
                            </span>
                          </div>
                        </div>
                        <div className="rounded-lg bg-slate-900/75 p-2">
                          <span className="text-[10px] text-slate-400">
                            Transferability
                          </span>
                          <div className="font-semibold text-amber-300">
                            {cert.soulbound ? "Soulbound (Locked)" : "Transferable"}
                          </div>
                        </div>
                        <div className="rounded-lg bg-slate-900/75 p-2">
                          <span className="text-[10px] text-slate-400">
                            {isClaim ? "Payout Amount" : "Coverage Amount"}
                          </span>
                          <div className="font-mono font-semibold text-[#10B981]">
                            {Number(cert.amountAvax).toFixed(4)} AVAX
                          </div>
                        </div>
                        <div className="rounded-lg bg-slate-900/75 p-2">
                          <span className="text-[10px] text-slate-400">
                            {isClaim ? "Claim Timestamp" : "Purchase / Expiry"}
                          </span>
                          <div className="font-mono text-[10px] text-slate-200">
                            {formatDateTime(cert.issuedAt)}
                            {!isClaim && cert.expiresAt
                              ? ` → ${new Date(cert.expiresAt * 1000).toLocaleDateString()}`
                              : ""}
                          </div>
                        </div>
                        {isClaim && cert.attestationHash && (
                          <div className="col-span-2 rounded-lg bg-slate-900/75 p-2">
                            <span className="text-[10px] text-slate-400">
                              Claim Reference (Oracle Digest) &amp; Reading
                            </span>
                            <div className="mt-0.5 flex min-w-0 items-center justify-between gap-2 font-mono text-[10px] text-sky-300">
                              <span className="min-w-0 flex-1 truncate">
                                {cert.attestationHash}
                              </span>
                              <span className="shrink-0 text-white">
                                @ {cert.observedValue}
                                {getHazardUnit(cert.hazardType)}
                              </span>
                            </div>
                          </div>
                        )}
                        <div className="col-span-2 rounded-lg bg-slate-900/75 p-2">
                          <span className="text-[10px] text-slate-400">
                            NFT Contract &amp; Privacy Guard
                          </span>
                          <div className="mt-0.5 flex min-w-0 items-center justify-between gap-2 font-mono text-[10px] text-slate-300">
                            <span className="min-w-0 flex-1 truncate">
                              {CERTIFICATE_CONTRACT_ADDRESS}
                            </span>
                            <span className="shrink-0 text-[#10B981]">
                              {isIpfs ? "IPFS Public (No PII)" : "Base64 On-Chain (No PII)"}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[11px]">
                        <div className="flex flex-wrap items-center gap-3">
                          {cert.mintTxHash ? (
                            <a
                              href={`https://testnet.snowtrace.io/tx/${cert.mintTxHash}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-[#10B981] hover:underline"
                            >
                              <span>Mint Tx</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <a
                              href={`https://testnet.snowtrace.io/token/${CERTIFICATE_CONTRACT_ADDRESS}?a=${cert.tokenId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-sky-300 hover:underline"
                            >
                              <span>Verify NFT</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}

                          {isClaim && cert.payoutTxHash && (
                            <a
                              href={`https://testnet.snowtrace.io/tx/${cert.payoutTxHash}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-emerald-300 hover:underline"
                            >
                              <span>Payout Tx</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}

                          {isIpfs && ipfsGatewayUrl && (
                            <a
                              href={ipfsGatewayUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-sky-300 hover:underline"
                            >
                              <span>IPFS JSON</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCertId(isExpanded ? null : cert.tokenId)
                            }
                            className="cursor-pointer rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10"
                          >
                            {isExpanded ? "Hide JSON" : "Metadata JSON"}
                          </button>

                          {!sandboxMode && !isIpfs && onPinCertificateToIpfs && (
                            <button
                              type="button"
                              onClick={() =>
                                onPinCertificateToIpfs(
                                  cert.tokenId,
                                  decoded,
                                  cert
                                )
                              }
                              disabled={isPinning}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 font-medium text-slate-200 hover:bg-white/10 disabled:opacity-50"
                            >
                              {isPinning ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <UploadCloud className="h-3 w-3 text-sky-400" />
                              )}
                              <span>Pin to IPFS</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-3 rounded-xl border border-white/10 bg-[#070B14] p-3">
                          <div className="mb-1.5 flex items-center justify-between text-[10px] text-slate-400">
                            <span>Verified ERC-721 Public Metadata (Zero PII)</span>
                            <span className="font-mono text-sky-300">
                              {isIpfs ? cert.tokenUri : "tokenURI Base64"}
                            </span>
                          </div>
                          <pre className="max-h-48 overflow-auto font-mono text-[10px] leading-relaxed text-emerald-200">
                            {JSON.stringify(
                              decoded
                                ? {
                                    name: decoded.name,
                                    description: decoded.description,
                                    attributes: decoded.attributes,
                                  }
                                : { tokenId: cert.tokenId, policyId: cert.policyId },
                              null,
                              2
                            )}
                          </pre>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SubTab 3: Claim History */}
      {subTab === "claims" && (
        <div className="glass-card rounded-2xl p-6">
          <div className="flex items-center gap-2 border-b border-white/10 pb-4">
            <FileCheck2 className="h-5 w-5 text-[#10B981]" />
            <h2 className="text-lg font-bold text-white">
              Verified Claim Settlement History
            </h2>
          </div>

          {claimEvents.length === 0 ? (
            <p className="mt-6 text-center text-xs text-slate-400">
              No on-chain claim payouts observed in recent Fuji blocks yet.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {claimEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="glass-card-subtle flex flex-wrap items-center justify-between gap-3 rounded-xl p-3.5 text-xs"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#10B981]/20 px-2 py-0.5 font-mono text-[10px] font-bold text-[#6ee7b7]">
                        PayoutExecuted
                      </span>
                      <span className="font-semibold text-white">
                        {ev.summary}
                      </span>
                      {ev.isSimulated ? (
                        <span className="rounded border border-amber-400/40 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                          TEST SIMULATION (NOT GENUINE WEATHER)
                        </span>
                      ) : (
                        <span className="rounded bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                          LIVE OPEN-METEO ORACLE
                        </span>
                      )}
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-400">
                      Block #{ev.blockNumber || "Local"} · Holder:{" "}
                      {ev.holder?.slice(0, 8)}...{ev.holder?.slice(-4)}
                    </div>
                  </div>

                  {ev.txHash && (
                    <a
                      href={`https://testnet.snowtrace.io/tx/${ev.txHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#10B981]/30 bg-[#10B981]/10 px-2.5 py-1 font-semibold text-[#10B981] hover:bg-[#10B981]/20"
                    >
                      <span>Snowtrace Tx</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SubTab 4: Full Transaction History */}
      {subTab === "txs" && (
        <div className="glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-2">
              <History className="h-5 w-5 text-sky-400" />
              <h2 className="text-lg font-bold text-white">
                On-Chain Protocol Transaction History
              </h2>
            </div>
            <a
              href={`https://testnet.snowtrace.io/address/${CONTRACT_ADDRESS}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-300 hover:underline"
            >
              <span>All Fuji Txs</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {onChainEvents.length === 0 ? (
            <p className="mt-6 text-center text-xs text-slate-400">
              No recent events indexed yet. Execute a deposit or policy purchase
              to view confirmed transactions.
            </p>
          ) : (
            <div className="mt-4 space-y-2.5">
              {onChainEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/5 bg-slate-900/60 px-4 py-3 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold ${
                        ev.type === "PayoutExecuted"
                          ? "bg-[#10B981]/20 text-[#6ee7b7]"
                          : ev.type === "PoolFunded"
                            ? "bg-sky-500/20 text-sky-300"
                            : ev.type === "PolicyExpired"
                              ? "bg-amber-500/20 text-amber-200"
                              : "bg-[#E84142]/20 text-[#fda4af]"
                      }`}
                    >
                      {ev.type}
                    </span>
                    <span className="text-slate-200">{ev.summary}</span>
                    {ev.isSimulated && (
                      <span className="rounded border border-amber-400/35 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                        TEST SIMULATION
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[11px] text-slate-500">
                      {ev.blockNumber ? `Blk #${ev.blockNumber}` : ev.time}
                    </span>
                    {ev.txHash ? (
                      <a
                        href={`https://testnet.snowtrace.io/tx/${ev.txHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#10B981] hover:underline"
                      >
                        <span>Snowtrace</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] text-violet-300">
                        Sandbox
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Policy Details Modal */}
      {selectedPolicy && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="glass-card w-full max-w-lg rounded-3xl p-6">
            <div className="flex items-start justify-between border-b border-white/10 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Info className="h-4 w-4 text-sky-400" />
                  <h3 className="text-lg font-bold text-white">
                    Policy #{selectedPolicy.id} Specification
                  </h3>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Verified on-chain parameters on AvaShieldV2
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPolicy(null)}
                className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex justify-between rounded-xl bg-slate-900/75 px-3.5 py-2.5">
                <span className="text-slate-400">Holder Address</span>
                <span className="font-mono text-white">
                  {selectedPolicy.holder}
                </span>
              </div>
              <div className="flex justify-between rounded-xl bg-slate-900/75 px-3.5 py-2.5">
                <span className="text-slate-400">Location &amp; Hazard</span>
                <span className="font-semibold text-white">
                  {selectedPolicy.city} · {selectedPolicy.hazardType}
                </span>
              </div>
              <div className="flex justify-between rounded-xl bg-slate-900/75 px-3.5 py-2.5">
                <span className="text-slate-400">Trigger Threshold</span>
                <span className="font-mono font-semibold text-white">
                  ≥ {selectedPolicy.threshold}{" "}
                  {getHazardUnit(selectedPolicy.hazardType)}
                </span>
              </div>
              <div className="flex justify-between rounded-xl bg-slate-900/75 px-3.5 py-2.5">
                <span className="text-slate-400">
                  Premium / Cover (
                  {Number(selectedPolicy.premium) > 0
                    ? `${(Number(selectedPolicy.payoutAmount) / Number(selectedPolicy.premium)).toFixed(1)}x`
                    : "Tiered"}
                  )
                </span>
                <span className="font-mono font-semibold text-[#10B981]">
                  {selectedPolicy.premium} AVAX → {selectedPolicy.payoutAmount}{" "}
                  AVAX
                </span>
              </div>
              <div className="flex justify-between rounded-xl bg-slate-900/75 px-3.5 py-2.5">
                <span className="text-slate-400">Created / Expires</span>
                <span className="font-mono text-slate-200">
                  {formatDateTime(selectedPolicy.createdAt)} →{" "}
                  {formatDateTime(selectedPolicy.expiresAt)}
                </span>
              </div>
              <div className="flex justify-between rounded-xl bg-slate-900/75 px-3.5 py-2.5">
                <span className="text-slate-400">Linked ERC-721 NFTs</span>
                <span className="font-mono text-sky-300">
                  Policy #{selectedPolicy.policyNftId || "--"} · Receipt #
                  {selectedPolicy.claimNftId || "--"}
                </span>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedPolicy(null)}
                className="cursor-pointer rounded-xl bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
