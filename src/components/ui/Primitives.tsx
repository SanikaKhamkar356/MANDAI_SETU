import React from 'react';
import { createPortal } from 'react-dom';
import { FlaskConical, RefreshCw, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export function Card({
  children,
  className = '',
  padding = 'p-4 sm:p-5',
}: {
  children: React.ReactNode;
  className?: string;
  padding?: string;
}) {
  return (
    <div
      className={`card-surface rounded-2xl bg-white border border-[#E3DEC9] shadow-[0_1px_3px_rgba(11,59,36,0.05)] ${padding} ${className}`}
    >
      {children}
    </div>
  );
}

type BadgeTone = 'emerald' | 'forest' | 'amber' | 'neutral' | 'rose' | 'demo';

const BADGE_STYLES: Record<BadgeTone, string> = {
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  forest: 'bg-[#0B3B24] text-emerald-50 border-[#0B3B24]',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  neutral: 'bg-[#F2EFE7] text-[#354E40] border-[#DED8C8]',
  rose: 'bg-rose-50 text-rose-800 border-rose-200',
  demo: 'bg-amber-100/90 text-amber-900 border-amber-300',
};

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide border whitespace-nowrap ${BADGE_STYLES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function DemoBanner({ compact = false }: { compact?: boolean }) {
  const { t, resetAllDemoData } = useApp();

  return (
    <div className="rounded-xl bg-amber-50/90 border border-amber-200 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
      <div className="flex items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-200/80 text-amber-950 font-extrabold text-[10px] tracking-wider shrink-0">
          <FlaskConical className="h-3 w-3" />
          {t.demoBadge}
        </span>
        <span className={`${compact ? 'truncate' : ''} text-amber-900/90 font-medium`}>
          {t.demoBannerText}
        </span>
      </div>
      <button
        type="button"
        onClick={resetAllDemoData}
        className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 hover:text-amber-950 underline underline-offset-2 cursor-pointer shrink-0"
      >
        <RefreshCw className="h-3 w-3" />
        {t.common.resetDemo}
      </button>
    </div>
  );
}

export function StatCard({
  label,
  value,
  sublabel,
  trend,
  icon,
  tone = 'emerald',
}: {
  label: string;
  value: string;
  sublabel?: string;
  trend?: string;
  icon: React.ReactNode;
  tone?: 'emerald' | 'amber' | 'forest';
}) {
  const iconBg =
    tone === 'amber'
      ? 'bg-amber-50 text-amber-700 border-amber-200'
      : tone === 'forest'
        ? 'bg-[#0B3B24] text-emerald-300 border-[#0B3B24]'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200';

  return (
    <Card className="animate-fade-up flex flex-col justify-between gap-2.5" padding="p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold text-[#4A6355] leading-snug">{label}</span>
        <span className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 ${iconBg}`}>
          {icon}
        </span>
      </div>
      <div>
        <div className="text-xl sm:text-2xl font-extrabold text-[#11241A] tabular-nums tracking-tight">
          {value}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          {trend && (
            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md">
              {trend}
            </span>
          )}
          {sublabel && <span className="text-[11px] font-medium text-[#5A7264]">{sublabel}</span>}
        </div>
      </div>
    </Card>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#072617]/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white border border-[#DCD6C8] shadow-2xl overflow-hidden animate-fade-up max-h-[90dvh] flex flex-col">
        <div className="px-5 py-4 border-b border-[#EDE9DE] flex items-start justify-between gap-3">
          <div>
            <h3 id="modal-title" className="text-base sm:text-lg font-bold text-[#11241A]">
              {title}
            </h3>
            {subtitle && <p className="text-xs text-[#4A6355] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="h-9 w-9 rounded-xl bg-[#F4F1E9] hover:bg-[#E7E2D4] flex items-center justify-center text-[#354E40] cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto pb-safe">{children}</div>
      </div>
    </div>,
    document.body
  );
}
