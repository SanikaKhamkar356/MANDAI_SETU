import React from 'react';
import {
  Download,
  FlaskConical,
  MessageSquare,
  RefreshCw,
  SunMedium,
  Volume2,
  WifiOff,
} from 'lucide-react';
import { LanguageSwitcher } from '../components/ui/LanguageSwitcher';
import { Badge, Card, DemoBanner } from '../components/ui/Primitives';
import { useApp } from '../context/AppContext';

export function SettingsScreen() {
  const {
    t,
    settings,
    updateSettings,
    installPwa,
    resetAllDemoData,
    triggerSkeletonDemo,
    setSimulateError,
    navigate,
  } = useApp();

  const ToggleRow = ({
    icon,
    title,
    description,
    checked,
    onChange,
  }: {
    icon: React.ReactNode;
    title: string;
    description: string;
    checked: boolean;
    onChange: (next: boolean) => void;
  }) => (
    <div className="flex items-start justify-between gap-3 py-3 border-b last:border-b-0 border-[#EFECE4]">
      <div className="flex items-start gap-3">
        <div className="h-9 w-9 rounded-xl bg-[#F5F2EA] border border-[#E2DDD0] flex items-center justify-center text-[#0B3B24] shrink-0">
          {icon}
        </div>
        <div>
          <div className="text-sm font-bold text-[#11241A]">{title}</div>
          <p className="text-xs text-[#4A6355] mt-0.5">{description}</p>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-7 w-12 shrink-0 rounded-full transition-colors cursor-pointer ${
          checked ? 'bg-emerald-600' : 'bg-[#CFC9B8]'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transform transition-transform mt-1 ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );

  return (
    <div className="space-y-5 animate-fade-up max-w-4xl">
      <DemoBanner />

      <div>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B3B24]">{t.settingsUi.title}</h1>
        <p className="text-xs sm:text-sm text-[#4A6355] mt-0.5">{t.settingsUi.subtitle}</p>
      </div>

      {/* Language Selection */}
      <Card className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-[#0B3B24]">{t.settingsUi.languageTitle}</h2>
            <p className="text-xs text-[#4A6355]">{t.settingsUi.languageDesc}</p>
          </div>
          <LanguageSwitcher />
        </div>
      </Card>

      {/* Field & Accessibility Preferences */}
      <Card>
        <h2 className="text-base font-extrabold text-[#0B3B24] mb-1">
          {t.settingsUi.accessibilityTitle}
        </h2>

        <ToggleRow
          icon={<SunMedium className="h-4 w-4" />}
          title={t.settingsUi.sunlightLabel}
          description="Boosts border and text contrast for bright outdoor mandi yards (Vivo Y75 5G & mobile)."
          checked={settings.sunlightContrast}
          onChange={(v) => updateSettings({ sunlightContrast: v })}
        />

        <ToggleRow
          icon={<WifiOff className="h-4 w-4" />}
          title={t.settingsUi.offlineLabel}
          description="Keep latest mandi prices and farm crop estimates accessible in low-network villages."
          checked={settings.offlineSyncPwa}
          onChange={(v) => updateSettings({ offlineSyncPwa: v })}
        />

        <ToggleRow
          icon={<MessageSquare className="h-4 w-4" />}
          title={t.settingsUi.smsLabel}
          description="Receive morning APMC spot updates and FPO pool closing reminders."
          checked={settings.smsWhatsappAlerts}
          onChange={(v) => updateSettings({ smsWhatsappAlerts: v })}
        />

        <ToggleRow
          icon={<Volume2 className="h-4 w-4" />}
          title={t.settingsUi.voiceToggleLabel}
          description="Short, clear Hindi & Marathi alert phrasing suited for audio readouts."
          checked={settings.voiceAdvisoryHindiMarathi}
          onChange={(v) => updateSettings({ voiceAdvisoryHindiMarathi: v })}
        />

        <div className="pt-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-[#11241A]">Price Spike Alert Threshold</span>
            <span className="text-emerald-700 tabular-nums">
              ±{settings.priceAlertThresholdPercent}% vs 7-day avg
            </span>
          </div>
          <input
            type="range"
            min={2}
            max={15}
            step={1}
            value={settings.priceAlertThresholdPercent}
            onChange={(e) =>
              updateSettings({ priceAlertThresholdPercent: Number(e.target.value) })
            }
            className="w-full accent-[#0B3B24] cursor-pointer"
          />
        </div>
      </Card>

      {/* PWA Install & Demo State Lab */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-[#0B3B24] flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-amber-700" />
            Demo State Lab &amp; PWA Actions
          </h2>
          <Badge tone="demo">{t.demoBadge}</Badge>
        </div>
        <p className="text-xs text-[#4A6355]">
          Preview loading skeletons, simulated network error recovery, or install the PWA shell.
        </p>

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="button"
            onClick={installPwa}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0B3B24] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>{t.common.installPwa}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              navigate('farmer');
              triggerSkeletonDemo();
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-[#CFC9B8] text-xs font-bold text-[#11241A] cursor-pointer"
          >
            {t.common.simulateSkeleton}
          </button>

          <button
            type="button"
            onClick={() => {
              navigate('farmer');
              setSimulateError(true);
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-[#CFC9B8] text-xs font-bold text-rose-700 cursor-pointer"
          >
            {t.common.simulateError}
          </button>

          <button
            type="button"
            onClick={resetAllDemoData}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-950 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{t.common.resetDemo}</span>
          </button>
        </div>
      </Card>
    </div>
  );
}
