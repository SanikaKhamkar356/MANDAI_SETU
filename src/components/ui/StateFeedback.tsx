import { AlertTriangle, CheckCircle2, Info, RefreshCw, Sprout, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Card } from './Primitives';

export function DashboardSkeleton() {
  return (
    <div className="space-y-4 animate-fade-up" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-2xl bg-white border border-[#E3DEC9] p-4 space-y-3">
            <div className="flex justify-between">
              <div className="h-3 w-20 rounded skeleton-shimmer" />
              <div className="h-8 w-8 rounded-xl skeleton-shimmer" />
            </div>
            <div className="h-7 w-24 rounded skeleton-shimmer" />
            <div className="h-3 w-28 rounded skeleton-shimmer" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-[#E3DEC9] p-5 space-y-4">
          <div className="h-5 w-48 rounded skeleton-shimmer" />
          <div className="h-48 w-full rounded-xl skeleton-shimmer" />
        </div>
        <div className="rounded-2xl bg-white border border-[#E3DEC9] p-5 space-y-3">
          <div className="h-5 w-36 rounded skeleton-shimmer" />
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-14 w-full rounded-xl skeleton-shimmer" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ErrorState({
  title = 'Unable to sync live mandi telemetry',
  message = 'Simulated network timeout. Your saved offline crops and cached FPO pool rates remain safe.',
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry: () => void;
}) {
  const { t } = useApp();
  return (
    <Card className="border-rose-200 bg-rose-50/60 text-center py-8 px-4 animate-fade-up">
      <div className="mx-auto h-12 w-12 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mb-3">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h3 className="text-base font-bold text-rose-950">{title}</h3>
      <p className="mt-1 text-xs sm:text-sm text-rose-800 max-w-md mx-auto">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B3B24] text-white text-sm font-bold hover:bg-[#14532D] cursor-pointer"
      >
        <RefreshCw className="h-4 w-4" />
        {t.common.retry}
      </button>
    </Card>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#CFC8B4] bg-[#FAF8F2] py-8 px-4 text-center">
      <div className="mx-auto h-11 w-11 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center mb-2.5">
        <Sprout className="h-5 w-5" />
      </div>
      <p className="text-sm font-bold text-[#11241A]">{title}</p>
      <p className="mt-1 text-xs text-[#4A6355] max-w-sm mx-auto">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-xl bg-white border border-[#D4CEBE] text-xs font-bold text-[#0B3B24] hover:bg-emerald-50 cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ToastStack() {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-5 right-3 left-3 sm:left-auto sm:w-96 z-50 flex flex-col gap-2 pointer-events-none"
    >
      {toasts.map((toast) => {
        const icon =
          toast.variant === 'warning' ? (
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
          ) : toast.variant === 'info' ? (
            <Info className="h-4 w-4 text-emerald-700 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          );

        return (
          <div
            key={toast.id}
            className="pointer-events-auto rounded-2xl bg-white border border-[#D7D1C0] shadow-xl p-3.5 flex items-start gap-3 animate-fade-up"
          >
            <div className="mt-0.5">{icon}</div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-[#11241A]">{toast.title}</p>
              {toast.description && (
                <p className="text-[11px] text-[#4A6355] mt-0.5 leading-snug">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-[#667D70] hover:text-[#11241A] p-1 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
