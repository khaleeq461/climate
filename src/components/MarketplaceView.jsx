import {
  ArrowRight,
  CloudRain,
  ShieldCheck,
  Sparkles,
  ThermometerSun,
} from "lucide-react";
import {
  PAKISTAN_CITIES,
  getActuarialTerms,
} from "../constants/climateData";
import { analyzeCityWeather } from "../utils/weatherAnalyzer";
import BuyPolicyForm from "./BuyPolicyForm";
import StepGuideBar from "./StepGuideBar";

const MARKETPLACE_PLANS = [
  {
    id: "swabi-flood",
    name: "Swabi Flash-Flood Guard",
    city: "Swabi/Topi",
    hazardLabel: "Heavy Rainfall (mm)",
    threshold: 50,
    durationDays: 30,
    premium: "0.01",
    audience: "KP farmers & watershed households",
  },
  {
    id: "multan-heat",
    name: "Multan Agri-Heat Shield",
    city: "Multan",
    hazardLabel: "Extreme Heat (°C)",
    threshold: 42,
    durationDays: 30,
    premium: "0.01",
    audience: "Outdoor workers & cotton growers",
  },
  {
    id: "karachi-monsoon",
    name: "Karachi Coastal Deluge Cover",
    city: "Karachi",
    hazardLabel: "Heavy Rainfall (mm)",
    threshold: 45,
    durationDays: 14,
    premium: "0.015",
    audience: "Coastal small businesses & commuters",
  },
  {
    id: "sukkur-heat",
    name: "Sukkur Peak Heatwave Plan",
    city: "Sukkur",
    hazardLabel: "Extreme Heat (°C)",
    threshold: 45,
    durationDays: 30,
    premium: "0.01",
    audience: "Upper Sindh families & micro-merchants",
  },
];

export default function MarketplaceView({
  cities = PAKISTAN_CITIES,
  account,
  sandboxMode,
  policies,
  poolStats,
  selectedCity,
  onSelectCity,
  selectedHazard,
  onSelectHazard,
  threshold,
  onChangeThreshold,
  premium,
  onChangePremium,
  durationDays,
  onChangeDurationDays,
  weatherByCity,
  weatherLoading,
  isLocating,
  isBuying,
  onDetectLocation,
  onApplyPreset,
  onSelectMarketplacePlan,
  onPurchasePolicy,
}) {
  return (
    <div className="space-y-6">
      <StepGuideBar
        hasWallet={Boolean(account)}
        hasLocationOrWeather={Object.keys(weatherByCity).length > 0}
        hasPolicy={policies.length > 0}
        hasSettledPolicy={policies.some((p) => p.claimed)}
        sandboxMode={sandboxMode}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Policy Builder */}
        <div className="lg:col-span-5">
          <BuyPolicyForm
            cities={cities}
            selectedCity={selectedCity}
            onSelectCity={onSelectCity}
            selectedHazard={selectedHazard}
            onSelectHazard={onSelectHazard}
            threshold={threshold}
            onChangeThreshold={onChangeThreshold}
            premium={premium}
            onChangePremium={onChangePremium}
            durationDays={durationDays}
            onChangeDurationDays={onChangeDurationDays}
            poolBalance={poolStats.poolBalance}
            reservedLiability={poolStats.reservedLiability}
            freeLiquidity={poolStats.freeLiquidity}
            weatherByCity={weatherByCity}
            weatherLoading={weatherLoading}
            isLocating={isLocating}
            isBuying={isBuying}
            sandboxMode={sandboxMode}
            isPaused={poolStats.isPaused}
            onDetectLocation={onDetectLocation}
            onApplyPreset={onApplyPreset}
            onPurchasePolicy={onPurchasePolicy}
          />
        </div>

        {/* Right: Parametric Policy Marketplace */}
        <div className="space-y-4 lg:col-span-7">
          <div className="glass-card rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#10B981]" />
                  <h2 className="text-lg font-bold text-white">
                    Parametric Policy Marketplace
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Select a standardized regional protection plan or customize
                  your own trigger on the left. Available unreserved pool
                  liquidity:{" "}
                  <strong className="font-mono text-[#10B981]">
                    {Number(poolStats.freeLiquidity).toFixed(4)} AVAX
                  </strong>
                  .
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {MARKETPLACE_PLANS.map((plan) => {
                const cityObj = cities.find((c) => c.name === plan.city);
                const w = weatherByCity[plan.city];
                const analysis = analyzeCityWeather(cityObj, w);
                const isRain = plan.hazardLabel.includes("Rain");
                const Icon = isRain ? CloudRain : ThermometerSun;
                const terms = getActuarialTerms(
                  plan.hazardLabel,
                  plan.threshold,
                  plan.premium
                );
                const payout = terms.payoutAvax.toFixed(3);
                const isActiveSelection =
                  selectedCity === plan.city &&
                  selectedHazard === plan.hazardLabel;

                return (
                  <div
                    key={plan.id}
                    className={`glass-card-subtle flex flex-col justify-between rounded-2xl p-4 transition ${
                      isActiveSelection
                        ? "border-[#E84142]/60 bg-[#E84142]/10"
                        : "hover:border-white/20"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div
                            className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                              isRain
                                ? "bg-sky-500/15 text-sky-400"
                                : "bg-[#E84142]/15 text-[#E84142]"
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold text-white">
                              {plan.name}
                            </h3>
                            <p className="text-[11px] text-slate-400">
                              {plan.city} · {plan.durationDays}d window
                            </p>
                          </div>
                        </div>

                        <span className="rounded-md bg-white/5 px-2 py-0.5 font-mono text-[10px] text-[#10B981]">
                          Risk {analysis.riskScore}/100
                        </span>
                      </div>

                      <p className="mt-3 text-xs text-slate-300">
                        {plan.audience}
                      </p>

                      <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-900/75 p-2.5 text-center">
                        <div>
                          <div className="text-[10px] text-slate-400">
                            Trigger
                          </div>
                          <div className="font-mono text-xs font-bold text-white">
                            ≥ {plan.threshold}
                            {isRain ? "mm" : "°C"}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">
                            Premium
                          </div>
                          <div className="font-mono text-xs font-bold text-slate-200">
                            {plan.premium} AVAX
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">
                            {terms.multiplier.toFixed(1)}x Cover
                          </div>
                          <div className="font-mono text-xs font-bold text-[#10B981]">
                            {payout} AVAX
                          </div>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectMarketplacePlan(plan)}
                      className="mt-4 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-white transition hover:border-[#E84142]/50 hover:bg-[#E84142]/20"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" />
                      <span>Load Plan in Builder</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
