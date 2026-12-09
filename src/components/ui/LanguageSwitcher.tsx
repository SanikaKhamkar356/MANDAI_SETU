import { Globe } from 'lucide-react';
import { LANGUAGE_LABELS } from '../../i18n/translations';
import { useApp } from '../../context/AppContext';
import type { Language } from '../../types/mandisetu';

interface LanguageSwitcherProps {
  compact?: boolean;
  darkSurface?: boolean;
}

const LANGS: Language[] = ['en', 'hi', 'mr'];

export function LanguageSwitcher({ compact = false, darkSurface = false }: LanguageSwitcherProps) {
  const { language, setLanguage } = useApp();

  return (
    <div
      role="group"
      aria-label="Select Language"
      className={`inline-flex items-center rounded-xl p-0.5 border ${
        darkSurface
          ? 'bg-white/10 border-white/15 text-white'
          : 'bg-[#EFECE4] border-[#DCD6C8] text-[#11241A]'
      }`}
    >
      {!compact && (
        <span className="pl-2 pr-1 text-[#4A6355]" aria-hidden="true">
          <Globe className={`h-3.5 w-3.5 ${darkSurface ? 'text-emerald-200' : 'text-[#0B3B24]'}`} />
        </span>
      )}
      {LANGS.map((code) => {
        const active = language === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLanguage(code)}
            aria-pressed={active}
            className={`min-h-[32px] ${
              compact ? 'px-2 text-[11px]' : 'px-2.5 text-xs'
            } py-1 rounded-lg font-semibold transition-all cursor-pointer ${
              active
                ? darkSurface
                  ? 'bg-emerald-500 text-white shadow-xs'
                  : 'bg-[#0B3B24] text-white shadow-xs'
                : darkSurface
                  ? 'text-emerald-100 hover:bg-white/10'
                  : 'text-[#354E40] hover:bg-white/70'
            }`}
          >
            {compact ? LANGUAGE_LABELS[code].short : LANGUAGE_LABELS[code].native}
          </button>
        );
      })}
    </div>
  );
}
