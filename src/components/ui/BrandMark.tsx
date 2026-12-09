interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  light?: boolean;
  showSubtext?: boolean;
  subtext?: string;
}

export function BrandMark({
  size = 'md',
  light = false,
  showSubtext = false,
  subtext,
}: BrandMarkProps) {
  const iconDim =
    size === 'sm' ? 'h-7 w-7 sm:h-8 sm:w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9';
  const titleClass =
    size === 'sm' ? 'text-sm sm:text-base' : size === 'lg' ? 'text-xl' : 'text-lg';

  return (
    <div className="inline-flex items-center gap-1.5 sm:gap-2.5 select-none">
      <div
        className={`${iconDim} shrink-0 rounded-xl bg-[#0B3B24] border border-emerald-500/35 flex items-center justify-center shadow-sm`}
      >
        <svg viewBox="0 0 64 64" className="h-[72%] w-[72%]" fill="none" aria-hidden="true">
          <path
            d="M10 45C15 30 25 23 32 23C39 23 49 30 54 45"
            stroke="#D97706"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path d="M12 45H52" stroke="#F7F5EF" strokeWidth="4" strokeLinecap="round" />
          <path d="M32 45V16" stroke="#10B981" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M32 26C25 25 19 19 19 12C26 12 32 18 32 26Z" fill="#10B981" />
          <path d="M32 21C39 20 45 14 45 7C38 7 32 13 32 21Z" fill="#34D399" />
        </svg>
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span
            className={`${titleClass} font-extrabold tracking-tight leading-none ${
              light ? 'text-white' : 'text-[#0B3B24]'
            }`}
          >
            MANDI<span className={light ? 'text-emerald-300' : 'text-emerald-600'}>SETU</span>
          </span>
        </div>
        {showSubtext && subtext && (
          <p
            className={`hidden md:block mt-0.5 text-[11px] font-medium truncate ${
              light ? 'text-emerald-100/80' : 'text-[#4A6355]'
            }`}
          >
            {subtext}
          </p>
        )}
      </div>
    </div>
  );
}
