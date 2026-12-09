import { useState } from 'react';
import type {
  MandiTrendPoint,
  PriceForecastPoint,
  RankedMandiResult,
} from '../../types/mandisetu';

export function PriceForecastChart({
  data,
  height = 210,
  compact = false,
}: {
  data: PriceForecastPoint[];
  height?: number;
  compact?: boolean;
}) {
  const [activeIndex, setActiveIndex] = useState<number>(data.length - 1);

  if (data.length === 0) return null;

  const width = 560;
  const padLeft = 46;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const allValues = data.flatMap((d) => [d.mandiSpot, d.aiForecast, d.collectivePool]);
  const minVal = Math.floor((Math.min(...allValues) * 0.94) / 100) * 100;
  const maxVal = Math.ceil((Math.max(...allValues) * 1.04) / 100) * 100;
  const range = Math.max(1, maxVal - minVal);

  const getX = (i: number) =>
    padLeft + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
  const getY = (val: number) => padTop + innerH - ((val - minVal) / range) * innerH;

  const toPath = (selector: (d: PriceForecastPoint) => number) =>
    data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(selector(d)).toFixed(1)}`).join(' ');

  const poolPath = toPath((d) => d.collectivePool);
  const aiPath = toPath((d) => d.aiForecast);
  const spotPath = toPath((d) => d.mandiSpot);

  const areaPath = `${poolPath} L ${getX(data.length - 1).toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`;

  const selected = data[Math.min(activeIndex, data.length - 1)];
  const yTicks = [minVal, Math.round((minVal + maxVal) / 2), maxVal];

  return (
    <div className="space-y-3">
      {/* Legend + Active Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#0B3B24]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" />
            FPO Pool
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#D97706]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
            AI Forecast
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[#5A7264]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#94A3B8]" />
            Mandi Spot
          </span>
        </div>
        {!compact && (
          <div className="inline-flex items-center gap-2 rounded-lg bg-[#F5F2EA] px-2.5 py-1 border border-[#E2DDD0] tabular-nums">
            <span className="font-bold text-[#11241A]">{selected.day}:</span>
            <span className="font-bold text-emerald-700">
              Pool ₹{selected.collectivePool.toLocaleString('en-IN')}
            </span>
            <span className="text-[#5A7264]">·</span>
            <span className="text-[#4A6355]">
              Spot ₹{selected.mandiSpot.toLocaleString('en-IN')}
            </span>
          </div>
        )}
      </div>

      {/* Responsive SVG */}
      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none overflow-visible"
          role="img"
          aria-label="Mandi spot versus AI forecast and FPO collective pool price chart"
        >
          <defs>
            <linearGradient id="poolAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid */}
          {yTicks.map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E5E0D3"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 6}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#647B6E] text-[10px] font-medium tabular-nums"
                >
                  ₹{tick}
                </text>
              </g>
            );
          })}

          {/* Area under FPO Pool */}
          <path d={areaPath} fill="url(#poolAreaGrad)" />

          {/* Mandi Spot Line */}
          <path
            d={spotPath}
            fill="none"
            stroke="#94A3B8"
            strokeWidth="2"
            strokeDasharray="4 3"
            strokeLinecap="round"
          />

          {/* AI Forecast Line */}
          <path
            d={aiPath}
            fill="none"
            stroke="#D97706"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Collective Pool Line */}
          <path
            d={poolPath}
            fill="none"
            stroke="#059669"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Active vertical guide */}
          <line
            x1={getX(activeIndex)}
            y1={padTop}
            x2={getX(activeIndex)}
            y2={padTop + innerH}
            stroke="#0B3B24"
            strokeOpacity="0.2"
            strokeWidth="1.5"
          />

          {/* Interactive Points & X Labels */}
          {data.map((d, i) => {
            const cx = getX(i);
            const cyPool = getY(d.collectivePool);
            const cyAi = getY(d.aiForecast);
            const isSelected = i === activeIndex;

            return (
              <g
                key={d.day}
                className="cursor-pointer"
                onMouseEnter={() => setActiveIndex(i)}
                onClick={() => setActiveIndex(i)}
              >
                <rect
                  x={cx - innerW / (data.length * 2)}
                  y={padTop}
                  width={innerW / data.length}
                  height={innerH + padBottom}
                  fill="transparent"
                />
                <circle
                  cx={cx}
                  cy={cyAi}
                  r={isSelected ? 4.5 : 3}
                  fill="#D97706"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <circle
                  cx={cx}
                  cy={cyPool}
                  r={isSelected ? 5.5 : 3.5}
                  fill="#059669"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  className={`text-[10px] font-semibold ${
                    isSelected ? 'fill-[#0B3B24]' : 'fill-[#5A7264]'
                  }`}
                >
                  {d.day}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export interface BarDatum {
  label: string;
  primary: number;
  secondary?: number;
  unit?: string;
}

export function ComparisonBarChart({
  data,
  primaryLabel,
  secondaryLabel,
}: {
  data: BarDatum[];
  primaryLabel: string;
  secondaryLabel?: string;
}) {
  const maxVal = Math.max(
    1,
    ...data.flatMap((d) => [d.primary, d.secondary ?? 0])
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#0B3B24]">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#0B3B24]" />
          {primaryLabel}
        </span>
        {secondaryLabel && (
          <span className="inline-flex items-center gap-1.5 font-medium text-[#5A7264]">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#D6D0C0]" />
            {secondaryLabel}
          </span>
        )}
      </div>
      <div className="space-y-3">
        {data.map((row) => {
          const primaryPct = Math.round((row.primary / maxVal) * 100);
          const secondaryPct = row.secondary ? Math.round((row.secondary / maxVal) * 100) : 0;
          return (
            <div key={row.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#11241A]">{row.label}</span>
                <span className="font-bold text-[#0B3B24] tabular-nums">
                  {row.primary.toLocaleString('en-IN')}
                  {row.unit ? ` ${row.unit}` : ''}
                  {row.secondary !== undefined && (
                    <span className="text-[#647B6E] font-medium">
                      {' '}
                      / {row.secondary.toLocaleString('en-IN')}
                    </span>
                  )}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#EFECE4] overflow-hidden relative">
                {row.secondary !== undefined && (
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-[#D6D0C0]"
                    style={{ width: `${secondaryPct}%` }}
                  />
                )}
                <div
                  className="relative h-full rounded-full bg-gradient-to-r from-[#0B3B24] to-[#10B981] transition-all duration-500"
                  style={{ width: `${primaryPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

export function RevenueDonutChart({
  slices,
  centerTitle,
  centerValue,
}: {
  slices: DonutSlice[];
  centerTitle: string;
  centerValue: string;
}) {
  const total = Math.max(
    1,
    slices.reduce((acc, s) => acc + s.value, 0)
  );
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative h-32 w-32 shrink-0">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke="#EFECE4"
            strokeWidth="14"
          />
          {slices.map((slice) => {
            const frac = slice.value / total;
            const dash = frac * circumference;
            const offset = -cumulative * circumference;
            cumulative += frac;
            return (
              <circle
                key={slice.label}
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke={slice.color}
                strokeWidth="14"
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={offset}
                strokeLinecap="butt"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-semibold text-[#5A7264] uppercase tracking-wider">
            {centerTitle}
          </span>
          <span className="text-sm font-extrabold text-[#11241A] tabular-nums">
            {centerValue}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2">
        {slices.map((slice) => {
          const pct = Math.round((slice.value / total) * 100);
          return (
            <div key={slice.label} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="font-semibold text-[#11241A] truncate">{slice.label}</span>
              </div>
              <span className="font-bold text-[#354E40] tabular-nums ml-2">
                {pct}% · ₹{Math.round(slice.value / 1000)}k
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MandiMinMaxTrendChart({
  points,
  height = 210,
}: {
  points: MandiTrendPoint[];
  height?: number;
}) {
  const [activeIndex, setActiveIndex] = useState<number>(Math.max(0, points.length - 1));

  if (points.length === 0) {
    return (
      <div className="h-44 rounded-xl bg-[#FAF8F2] border border-dashed border-[#D7D1C0] flex items-center justify-center text-xs font-semibold text-[#5A7264]">
        No trend dates available for the active filter selection.
      </div>
    );
  }

  const safeIdx = Math.min(activeIndex, points.length - 1);
  const selected = points[safeIdx];

  const width = 560;
  const padLeft = 48;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const nums = points.flatMap((p) =>
    [p.minPrice, p.modalPrice, p.maxPrice].filter((v): v is number => v !== null)
  );
  const minVal = Math.floor((Math.min(...nums) * 0.94) / 100) * 100;
  const maxVal = Math.ceil((Math.max(...nums) * 1.05) / 100) * 100;
  const range = Math.max(1, maxVal - minVal);

  const getX = (i: number) =>
    padLeft + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const getY = (val: number) => padTop + innerH - ((val - minVal) / range) * innerH;

  const modalPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(p.modalPrice).toFixed(1)}`)
    .join(' ');

  const maxPath = points
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(p.maxPrice ?? p.modalPrice).toFixed(1)}`
    )
    .join(' ');

  const minPath = points
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(p.minPrice ?? p.modalPrice).toFixed(1)}`
    )
    .join(' ');

  const yTicks = [minVal, Math.round((minVal + maxVal) / 2), maxVal];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#0B3B24]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" />
            Modal
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#D97706]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" />
            Max
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-[#5A7264]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#64748B]" />
            Min
          </span>
        </div>

        <div className="inline-flex flex-wrap items-center gap-2 rounded-lg bg-[#F5F2EA] px-2.5 py-1 border border-[#E2DDD0] tabular-nums">
          <span className="font-bold text-[#11241A]">{selected.date}:</span>
          <span className="font-bold text-emerald-700">
            Modal ₹{selected.modalPrice.toLocaleString('en-IN')}
          </span>
          {selected.minPrice !== null && selected.maxPrice !== null && (
            <span className="text-[#4A6355]">
              (₹{selected.minPrice.toLocaleString('en-IN')}–₹
              {selected.maxPrice.toLocaleString('en-IN')})
            </span>
          )}
        </div>
      </div>

      <div className="w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto select-none overflow-visible"
          role="img"
          aria-label="Mandi minimum, modal, and maximum price trend chart"
        >
          {yTicks.map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E5E0D3"
                  strokeDasharray="4 4"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 6}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#647B6E] text-[10px] font-medium tabular-nums"
                >
                  ₹{tick}
                </text>
              </g>
            );
          })}

          {points.length > 1 && (
            <>
              <path
                d={maxPath}
                fill="none"
                stroke="#D97706"
                strokeWidth="2"
                strokeDasharray="4 3"
                strokeLinecap="round"
              />
              <path
                d={minPath}
                fill="none"
                stroke="#64748B"
                strokeWidth="2"
                strokeDasharray="4 3"
                strokeLinecap="round"
              />
              <path
                d={modalPath}
                fill="none"
                stroke="#059669"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          )}

          {points.map((p, i) => {
            const cx = getX(i);
            const cy = getY(p.modalPrice);
            const isSel = i === safeIdx;
            return (
              <g
                key={p.date}
                className="cursor-pointer"
                onMouseEnter={() => setActiveIndex(i)}
                onClick={() => setActiveIndex(i)}
              >
                <rect
                  x={cx - innerW / Math.max(2, points.length * 2)}
                  y={padTop}
                  width={innerW / Math.max(1, points.length)}
                  height={innerH + padBottom}
                  fill="transparent"
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSel ? 5.5 : 4}
                  fill="#059669"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <text
                  x={cx}
                  y={height - 8}
                  textAnchor="middle"
                  className={`text-[10px] font-semibold ${
                    isSel ? 'fill-[#0B3B24]' : 'fill-[#5A7264]'
                  }`}
                >
                  {p.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function NetRealizationChart({ results }: { results: RankedMandiResult[] }) {
  const top = results.slice(0, 5);
  if (top.length === 0) return null;

  const maxGross = Math.max(1, ...top.map((r) => r.grossAmount));

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center gap-4 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#0B3B24]">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#059669]" />
          Est. Net Realization
        </span>
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#D97706]">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#F59E0B]" />
          Est. Transport &amp; Charges
        </span>
      </div>

      <div className="space-y-3">
        {top.map((item) => {
          const netSafe = Math.max(0, item.estimatedNetRealization);
          const netPct = Math.round((netSafe / maxGross) * 100);
          const expPct = Math.round((item.totalExpenses / maxGross) * 100);

          return (
            <div key={item.record.id} className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                      item.rank === 1
                        ? 'bg-[#0B3B24] text-emerald-200'
                        : 'bg-[#EFECE4] text-[#354E40]'
                    }`}
                  >
                    #{item.rank}
                  </span>
                  <span className="font-bold text-[#11241A] truncate">
                    {item.record.market}
                  </span>
                  <span className="text-[10px] font-semibold text-[#5A7264] shrink-0">
                    ({item.distanceKm !== null ? `${item.distanceKm} km` : 'Dist. N/A'})
                  </span>
                </div>
                <div className="tabular-nums text-[11px] font-bold">
                  <span className="text-[#0B3B24]">
                    Net ₹{item.estimatedNetRealization.toLocaleString('en-IN')}
                  </span>
                  <span className="text-[#5A7264] font-medium">
                    {' '}
                    / Gross ₹{item.grossAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="h-3 w-full rounded-full bg-[#EFECE4] overflow-hidden flex">
                <div
                  className="h-full bg-gradient-to-r from-[#0B3B24] to-[#10B981] transition-all duration-300"
                  style={{ width: `${netPct}%` }}
                  title={`Estimated Net: ₹${item.estimatedNetRealization.toLocaleString('en-IN')}`}
                />
                <div
                  className="h-full bg-[#F59E0B] transition-all duration-300"
                  style={{ width: `${Math.min(100 - netPct, expPct)}%` }}
                  title={`Estimated Expenses: ₹${item.totalExpenses.toLocaleString('en-IN')}`}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
