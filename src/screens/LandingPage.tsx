import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Building2,
  Calculator,
  CheckCircle2,
  Download,
  FlaskConical,
  Layers,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sprout,
  TrendingUp,
  Users,
} from 'lucide-react';
import { PriceForecastChart } from '../components/charts/Charts';
import { BrandMark } from '../components/ui/BrandMark';
import { LanguageSwitcher } from '../components/ui/LanguageSwitcher';
import { Badge, Card } from '../components/ui/Primitives';
import { useApp } from '../context/AppContext';
import { PRICE_FORECAST_SERIES } from '../data/demoData';
import type { UserRole } from '../types/mandisetu';

export function LandingPage() {
  const { t, navigate, openRoleAuth, isAuthenticated, role, installPwa, language } = useApp();
  const [selectedCrop, setSelectedCrop] = useState<'onion' | 'soybean' | 'tur'>('onion');
  const [calcQty, setCalcQty] = useState<number>(40);

  const openWorkspace = (targetRole: UserRole) => {
    if (isAuthenticated && role === targetRole) {
      navigate(targetRole);
      return;
    }
    openRoleAuth(targetRole, 'login');
  };

  const spotRate = selectedCrop === 'onion' ? 2480 : selectedCrop === 'soybean' ? 4620 : 7850;
  const poolRate = selectedCrop === 'onion' ? 2890 : selectedCrop === 'soybean' ? 5180 : 8240;
  const extraGain = (poolRate - spotRate) * calcQty;

  const cropTabs: { id: 'onion' | 'soybean' | 'tur'; label: Record<string, string> }[] = [
    { id: 'onion', label: { en: 'Red Onion', hi: 'लाल प्याज़', mr: 'लाल कांदा' } },
    { id: 'soybean', label: { en: 'Soybean', hi: 'सोयाबीन', mr: 'सोयाबीन' } },
    { id: 'tur', label: { en: 'Tur Dal', hi: 'तुअर दाल', mr: 'तूर डाळ' } },
  ];

  const roleCards: {
    role: UserRole;
    title: string;
    desc: string;
    metric: string;
    icon: React.ReactNode;
  }[] = [
    {
      role: 'farmer',
      title: t.roles.farmer,
      desc: 'AI mandi prices, crop readiness tracker, FPO pool joining & instant payout ledger.',
      metric: '+14.8% avg pool uplift (Demo)',
      icon: <Sprout className="h-5 w-5 text-emerald-700" />,
    },
    {
      role: 'fpo',
      title: t.roles.fpo,
      desc: 'Aggregate farmer harvests into 250+ Qtl grade-verified collective lots & dispatch.',
      metric: '82 active farmer members (Demo)',
      icon: <Layers className="h-5 w-5 text-emerald-700" />,
    },
    {
      role: 'buyer',
      title: t.roles.buyer,
      desc: 'Bid transparently on moisture-verified FPO lots with escrow protection & traceability.',
      metric: '0% opaque middleman fee (Demo)',
      icon: <ShoppingBag className="h-5 w-5 text-emerald-700" />,
    },
    {
      role: 'admin',
      title: t.roles.admin,
      desc: 'Verify FPO & buyer KYC, monitor regional APMC price spikes & platform telemetry.',
      metric: '42 Mandis monitored (Demo)',
      icon: <ShieldCheck className="h-5 w-5 text-emerald-700" />,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F7F5EF] text-[#11241A] flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-[#F7F5EF]/90 backdrop-blur-md border-b border-[#E3DEC9] pt-safe">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-15 sm:h-16 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="text-left min-w-0 shrink cursor-pointer"
          >
            <BrandMark size="sm" showSubtext subtext={t.brandTagline} />
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden sm:block">
              <LanguageSwitcher />
            </div>
            <div className="sm:hidden">
              <LanguageSwitcher compact />
            </div>

            <button
              type="button"
              onClick={() => openRoleAuth('farmer', 'login')}
              className="hidden md:inline-flex items-center min-h-[40px] px-3.5 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold text-[#0B3B24] hover:bg-emerald-50 cursor-pointer"
            >
              {t.nav.login}
            </button>
            <button
              type="button"
              onClick={() =>
                isAuthenticated ? navigate(role) : openRoleAuth('farmer', 'register')
              }
              className="inline-flex items-center gap-1 min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 rounded-xl bg-[#0B3B24] text-white text-[11px] sm:text-xs font-bold hover:bg-[#14532D] shadow-xs whitespace-nowrap cursor-pointer"
            >
              <span>{isAuthenticated ? t.roles[role] : t.nav.register}</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="relative overflow-hidden bg-krishi-grid border-b border-[#E3DEC9]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-14 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Hero Copy */}
            <div className="lg:col-span-6 space-y-5 animate-fade-up">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="forest">
                  <Sparkles className="h-3 w-3 text-emerald-300" />
                  {t.landing.eyebrow}
                </Badge>
                <Badge tone="demo">
                  <FlaskConical className="h-3 w-3" />
                  {t.demoBadge}
                </Badge>
              </div>

              <h1 className="text-[1.75rem] sm:text-4xl lg:text-[2.75rem] font-extrabold text-[#0B3B24] leading-[1.15] tracking-tight">
                {t.landing.heroTitle}
              </h1>

              <p className="text-sm sm:text-base text-[#354E40] leading-relaxed max-w-xl">
                {t.landing.heroSubtitle}
              </p>

              {/* Primary CTAs */}
              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => openRoleAuth('farmer', 'register')}
                  className="min-h-[48px] px-5 py-3 rounded-2xl bg-[#0B3B24] hover:bg-[#14532D] text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-md shadow-[#0B3B24]/15 cursor-pointer"
                >
                  <span>{t.landing.ctaPrimary}</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openWorkspace(isAuthenticated ? role : 'farmer')}
                  className="min-h-[48px] px-5 py-3 rounded-2xl bg-white hover:bg-emerald-50 border border-[#C8C1AE] text-[#0B3B24] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <BarChart3 className="h-4 w-4 text-emerald-700" />
                  <span>{isAuthenticated ? `Open ${t.roles[role]}` : t.landing.ctaSecondary}</span>
                </button>
              </div>

              {/* Pilot / Demo Trust Metrics */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-4 pt-3">
                <div className="rounded-2xl bg-white/90 border border-[#E2DDD0] p-3">
                  <div className="text-base sm:text-xl font-extrabold text-[#0B3B24] tabular-nums">
                    +16.5%
                  </div>
                  <div className="text-[11px] font-semibold text-[#4A6355]">
                    Pool Price Uplift (Demo)
                  </div>
                </div>
                <div className="rounded-2xl bg-white/90 border border-[#E2DDD0] p-3">
                  <div className="text-base sm:text-xl font-extrabold text-[#0B3B24] tabular-nums">
                    42
                  </div>
                  <div className="text-[11px] font-semibold text-[#4A6355]">
                    APMCs Tracked (Demo)
                  </div>
                </div>
                <div className="rounded-2xl bg-white/90 border border-[#E2DDD0] p-3">
                  <div className="text-base sm:text-xl font-extrabold text-[#0B3B24] tabular-nums">
                    3 Lang
                  </div>
                  <div className="text-[11px] font-semibold text-[#4A6355]">
                    EN · हिं · मरा
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive AI Signal & Collective Uplift Card */}
            <div className="lg:col-span-6 space-y-4">
              <Card className="border-[#D7D1C0] shadow-lg shadow-[#0B3B24]/5" padding="p-4 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#EFECE4]">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                      <h2 className="text-sm sm:text-base font-extrabold text-[#0B3B24]">
                        {t.landing.liveSignalTitle}
                      </h2>
                    </div>
                    <p className="text-xs text-[#4A6355] mt-0.5">{t.landing.liveSignalDesc}</p>
                  </div>
                  <Badge tone="demo">{t.demoBadge}</Badge>
                </div>

                {/* Commodity Selector Pills */}
                <div className="flex items-center gap-1.5 py-3 overflow-x-auto no-scrollbar">
                  {cropTabs.map((crop) => {
                    const active = selectedCrop === crop.id;
                    return (
                      <button
                        key={crop.id}
                        type="button"
                        onClick={() => setSelectedCrop(crop.id)}
                        className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#0B3B24] text-white'
                            : 'bg-[#F3F0E8] text-[#354E40] hover:bg-[#E7E2D5]'
                        }`}
                      >
                        {crop.label[language]}
                      </button>
                    );
                  })}
                </div>

                <PriceForecastChart data={PRICE_FORECAST_SERIES[selectedCrop]} height={195} />

                {/* Interactive Collective Uplift Calculator */}
                <div className="mt-4 rounded-2xl bg-[#0B3B24] text-white p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-200">
                      <Calculator className="h-4 w-4 text-emerald-300" />
                      <span>{t.landing.ctaCalculator}</span>
                    </div>
                    <span className="text-xs font-extrabold tabular-nums bg-white/10 px-2.5 py-1 rounded-lg">
                      {calcQty} {t.common.quintals}
                    </span>
                  </div>

                  <input
                    type="range"
                    min={5}
                    max={120}
                    step={5}
                    value={calcQty}
                    onChange={(e) => setCalcQty(Number(e.target.value))}
                    aria-label="Harvest quantity in quintals"
                    className="w-full accent-emerald-400 cursor-pointer"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div>
                      <div className="text-[11px] text-emerald-100/80">
                        Spot ₹{spotRate.toLocaleString('en-IN')} → Pool ₹{poolRate.toLocaleString('en-IN')}{' '}
                        {t.common.perQuintal}
                      </div>
                      <div className="text-lg sm:text-xl font-extrabold text-emerald-300 tabular-nums">
                        +₹{extraGain.toLocaleString('en-IN')} extra earnings
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openWorkspace('farmer')}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#052012] text-xs font-extrabold cursor-pointer"
                    >
                      Join Pool
                    </button>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* Feature Highlights */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-6">
          <div className="max-w-2xl">
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B3B24]">
              {t.landing.featuresHeading}
            </h2>
            <p className="mt-1.5 text-sm text-[#4A6355]">{t.landing.featuresSub}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                icon: <TrendingUp className="h-5 w-5 text-emerald-700" />,
                title: t.landing.f1Title,
                desc: t.landing.f1Desc,
              },
              {
                icon: <Users className="h-5 w-5 text-emerald-700" />,
                title: t.landing.f2Title,
                desc: t.landing.f2Desc,
              },
              {
                icon: <Building2 className="h-5 w-5 text-emerald-700" />,
                title: t.landing.f3Title,
                desc: t.landing.f3Desc,
              },
              {
                icon: <CheckCircle2 className="h-5 w-5 text-emerald-700" />,
                title: t.landing.f4Title,
                desc: t.landing.f4Desc,
              },
            ].map((feat) => (
              <Card key={feat.title} className="flex flex-col gap-3">
                <div className="h-10 w-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                  {feat.icon}
                </div>
                <h3 className="text-sm font-extrabold text-[#11241A]">{feat.title}</h3>
                <p className="text-xs text-[#4A6355] leading-relaxed">{feat.desc}</p>
              </Card>
            ))}
          </div>
        </section>

        {/* How Collective Selling Works */}
        <section className="bg-[#0B3B24] text-white py-10 sm:py-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
            <h2 className="text-xl sm:text-2xl font-extrabold">{t.landing.howHeading}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { num: '01', text: t.landing.step1 },
                { num: '02', text: t.landing.step2 },
                { num: '03', text: t.landing.step3 },
              ].map((step) => (
                <div
                  key={step.num}
                  className="rounded-2xl bg-white/8 border border-white/15 p-5 space-y-2"
                >
                  <span className="inline-block text-xs font-extrabold tracking-widest text-emerald-300 bg-emerald-500/15 px-2.5 py-1 rounded-lg">
                    STEP {step.num}
                  </span>
                  <p className="text-sm text-emerald-50 leading-relaxed font-medium">{step.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Role Workspaces Preview */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B3B24]">
                {t.landing.rolesHeading}
              </h2>
              <p className="mt-1 text-sm text-[#4A6355]">{t.landing.rolesSub}</p>
            </div>
            <button
              type="button"
              onClick={installPwa}
              className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#CFC9B8] text-xs font-bold text-[#0B3B24] hover:bg-emerald-50 cursor-pointer"
            >
              <Download className="h-4 w-4 text-emerald-700" />
              <span>{t.common.installPwa}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {roleCards.map((item) => (
              <button
                key={item.role}
                type="button"
                onClick={() => openWorkspace(item.role)}
                className="text-left group rounded-2xl bg-white border border-[#E3DEC9] hover:border-emerald-600 p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="h-10 w-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                      {item.icon}
                    </span>
                    <span className="text-[11px] font-bold text-emerald-700 group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1">
                      Open <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-[#11241A]">{item.title}</h3>
                    <p className="mt-1 text-xs text-[#4A6355] leading-relaxed">{item.desc}</p>
                  </div>
                </div>
                <div className="pt-2 border-t border-[#F0ECE2] text-[11px] font-bold text-[#0B3B24]">
                  {item.metric}
                </div>
              </button>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E3DEC9] bg-[#EFECE4] py-6 px-4 sm:px-6 pb-safe">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#4A6355]">
          <div className="space-y-1">
            <BrandMark size="sm" />
            <p className="font-medium">{t.landing.footerNote}</p>
          </div>
          <div className="flex flex-wrap gap-3 font-bold text-[#0B3B24]">
            <button type="button" onClick={() => openWorkspace('farmer')} className="hover:underline cursor-pointer">
              {t.nav.farmer}
            </button>
            <button type="button" onClick={() => openWorkspace('buyer')} className="hover:underline cursor-pointer">
              {t.nav.buyer}
            </button>
            <button type="button" onClick={() => openWorkspace('fpo')} className="hover:underline cursor-pointer">
              {t.nav.fpo}
            </button>
            <button type="button" onClick={() => openWorkspace('admin')} className="hover:underline cursor-pointer">
              {t.nav.admin}
            </button>
            <button
              type="button"
              onClick={() => openRoleAuth('farmer', 'login')}
              className="hover:underline cursor-pointer"
            >
              {t.nav.login}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
