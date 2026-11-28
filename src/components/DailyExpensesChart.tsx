import { BarChart2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  DAYS_IN_MONTH,
  ExpenseItem,
  buildDailySeries,
  buildWeeklySeries,
  formatCOP,
  formatCompactAxisCOP,
} from '../data/budgetData';

type ChartGranularity = 'dias' | 'semanas' | 'mes';

interface DailyExpensesChartProps {
  expenses: ExpenseItem[];
  monthlyBudget: number;
}

interface TooltipData {
  dateText: string;
  amountText: string;
  detailText?: string;
  xPercent: number;
  yPercent: number;
  isMuted?: boolean;
}

export function DailyExpensesChart({ expenses, monthlyBudget }: DailyExpensesChartProps) {
  const [granularity, setGranularity] = useState<ChartGranularity>('dias');
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const dailySeries = useMemo(() => buildDailySeries(expenses), [expenses]);
  const weeklySeries = useMemo(() => buildWeeklySeries(expenses), [expenses]);

  // SVG layout dimensions with generous bottom padding for visible X-axis ticks + axis title
  const svgW = 860;
  const svgH = 250;
  const padL = 56;
  const padR = 20;
  const padT = 22;
  const padB = 50;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const yConfig = useMemo(() => {
    if (granularity === 'dias') {
      const peak = Math.max(...dailySeries.map((d) => d.amount), 200000);
      const max = Math.max(200000, Math.ceil(peak / 50000) * 50000);
      const step = Math.round(max / 4);
      return { max, ticks: [0, step, step * 2, step * 3, max] };
    }
    if (granularity === 'semanas') {
      const peak = Math.max(...weeklySeries.map((w) => w.amount), 800000);
      const max = Math.max(800000, Math.ceil(peak / 200000) * 200000);
      const step = Math.round(max / 4);
      return { max, ticks: [0, step, step * 2, step * 3, max] };
    }
    const peakCum = Math.max(...dailySeries.map((d) => d.cumulative), monthlyBudget);
    const max = Math.max(monthlyBudget, Math.ceil(peakCum / 400000) * 400000);
    const step = Math.round(max / 4);
    return { max, ticks: [0, step, step * 2, step * 3, max] };
  }, [granularity, dailySeries, weeklySeries, monthlyBudget]);

  const getY = (val: number) => {
    if (yConfig.max <= 0) return padT + plotH;
    const clamped = Math.min(val, yConfig.max);
    return padT + plotH - (clamped / yConfig.max) * plotH;
  };

  const xDayTicks = new Set([1, 5, 10, 15, 20, 25, 30]);

  const activeTooltip: TooltipData | null = useMemo(() => {
    if (hoveredIndex === null) return null;

    if (granularity === 'dias') {
      const d = dailySeries[hoveredIndex];
      if (!d) return null;
      const stepX = plotW / DAYS_IN_MONTH;
      const cx = padL + (d.day - 0.5) * stepX;
      const barTopY = d.isFuture
        ? padT + plotH - 8
        : getY(d.amount);

      return {
        dateText: `${d.weekdayLabel}, ${d.dateLabel}`,
        amountText: d.isFuture ? 'Día próximo' : formatCOP(d.amount),
        detailText:
          d.isFuture
            ? 'Sin movimientos aún'
            : d.items.length === 1
            ? d.items[0].description
            : d.items.length > 1
            ? `${d.items.length} gastos registrados`
            : 'Sin gastos registrados',
        xPercent: (cx / svgW) * 100,
        yPercent: (Math.max(padT + 10, barTopY) / svgH) * 100,
        isMuted: d.isFuture || d.amount === 0,
      };
    }

    if (granularity === 'semanas') {
      const w = weeklySeries[hoveredIndex];
      if (!w) return null;
      const stepX = plotW / weeklySeries.length;
      const cx = padL + (hoveredIndex + 0.5) * stepX;
      const barTopY = getY(w.amount);

      return {
        dateText: `${w.label} · ${w.rangeLabel}`,
        amountText: formatCOP(w.amount),
        detailText: 'Total semanal acumulado',
        xPercent: (cx / svgW) * 100,
        yPercent: (Math.max(padT + 10, barTopY) / svgH) * 100,
      };
    }

    const d = dailySeries[hoveredIndex];
    if (!d || d.isFuture) return null;
    const stepX = plotW / DAYS_IN_MONTH;
    const cx = padL + (d.day - 0.5) * stepX;
    const cy = getY(d.cumulative);

    return {
      dateText: `${d.weekdayLabel}, ${d.dateLabel}`,
      amountText: formatCOP(d.cumulative),
      detailText: `Del día: ${formatCOP(d.amount)}`,
      xPercent: (cx / svgW) * 100,
      yPercent: (Math.max(padT + 10, cy) / svgH) * 100,
    };
  }, [hoveredIndex, granularity, dailySeries, weeklySeries, plotW, plotH, yConfig.max]);

  const cumulativePoints = useMemo(() => {
    const stepX = plotW / DAYS_IN_MONTH;
    return dailySeries
      .filter((d) => !d.isFuture)
      .map((d) => ({
        x: padL + (d.day - 0.5) * stepX,
        y: getY(d.cumulative),
        day: d.day,
      }));
  }, [dailySeries, plotW, yConfig.max]);

  const cumulativeLinePath = cumulativePoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const cumulativeAreaPath =
    cumulativePoints.length > 0
      ? `${cumulativeLinePath} L ${cumulativePoints[cumulativePoints.length - 1].x.toFixed(1)} ${(
          padT + plotH
        ).toFixed(1)} L ${cumulativePoints[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const xAxisTitle =
    granularity === 'semanas'
      ? 'Semanas de noviembre 2026'
      : 'Fecha (Días de noviembre 2026)';

  // Clamp tooltip horizontal alignment near edges so it never overflows card
  const tooltipTranslateX = activeTooltip
    ? activeTooltip.xPercent < 16
      ? '-12%'
      : activeTooltip.xPercent > 84
      ? '-88%'
      : '-50%'
    : '-50%';

  return (
    <section
      aria-labelledby="gastos-del-mes-titulo"
      className="rounded-2xl bg-gradient-to-b from-[#171A3C] to-[#131532] border border-white/[0.08] p-5 sm:p-6"
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <BarChart2 className="w-5 h-5 text-[#8E76FF]" strokeWidth={2.2} aria-hidden="true" />
          <h2
            id="gastos-del-mes-titulo"
            className="font-display text-base sm:text-lg font-semibold tracking-tight text-white"
          >
            Gastos del Mes
          </h2>
        </div>

        <div
          role="tablist"
          aria-label="Agrupación de gastos del mes"
          className="inline-flex items-center p-1 rounded-full bg-[#22254D] border border-white/[0.06]"
        >
          {(
            [
              { id: 'dias', label: 'Días' },
              { id: 'semanas', label: 'Semanas' },
              { id: 'mes', label: 'Mes' },
            ] as const
          ).map((tab) => {
            const active = granularity === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setGranularity(tab.id);
                  setHoveredIndex(null);
                }}
                className={`px-3.5 py-1 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C5CFF] ${
                  active
                    ? 'bg-[#7C5CFF] text-white shadow-sm'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Chart Container with Floating Tooltip */}
      <div className="relative w-full">
        {activeTooltip && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute z-20 -translate-y-full pb-2.5 transition-all duration-100"
            style={{
              left: `${activeTooltip.xPercent}%`,
              top: `${activeTooltip.yPercent}%`,
              transform: `translate(${tooltipTranslateX}, -100%)`,
            }}
          >
            <div className="rounded-xl bg-[#0D0F26]/95 border border-[#8E76FF]/45 shadow-xl shadow-black/45 px-3.5 py-2.5 min-w-[168px] backdrop-blur-sm">
              <p className="text-[11px] font-medium text-slate-300 whitespace-nowrap">
                {activeTooltip.dateText}
              </p>
              <p
                className={`mt-0.5 text-sm font-bold tabular-nums whitespace-nowrap ${
                  activeTooltip.isMuted ? 'text-slate-300' : 'text-white'
                }`}
              >
                {activeTooltip.amountText}
              </p>
              {activeTooltip.detailText && (
                <p className="mt-0.5 text-[11px] text-[#B8A3FF] truncate max-w-[210px]">
                  {activeTooltip.detailText}
                </p>
              )}
            </div>
          </div>
        )}

        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full h-auto overflow-visible select-none"
          role="img"
          aria-label="Gráfico de gastos del mes en pesos colombianos"
          onMouseLeave={() => setHoveredIndex(null)}
        >
          <defs>
            <linearGradient id="violetBarGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#9A7DFF" />
              <stop offset="100%" stopColor="#5D3FD3" />
            </linearGradient>
            <linearGradient id="violetBarHoverGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#C4B5FD" />
              <stop offset="100%" stopColor="#7C5CFF" />
            </linearGradient>
            <linearGradient id="violetAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7C5CFF" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#7C5CFF" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines & Y-Axis Labels */}
          {yConfig.ticks.map((tick) => {
            const y = getY(tick);
            const isBase = tick === 0;
            return (
              <g key={tick}>
                <line
                  x1={padL}
                  y1={y}
                  x2={svgW - padR}
                  y2={y}
                  stroke={isBase ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.06)'}
                  strokeWidth={isBase ? 1.25 : 1}
                />
                <text
                  x={padL - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-300 text-[11px] font-medium tabular-nums"
                >
                  {formatCompactAxisCOP(tick)}
                </text>
              </g>
            );
          })}

          {/* Vertical guide lines on labeled X-axis ticks */}
          {granularity !== 'semanas' &&
            dailySeries.map((d) => {
              if (!xDayTicks.has(d.day)) return null;
              const stepX = plotW / DAYS_IN_MONTH;
              const cx = padL + (d.day - 0.5) * stepX;
              return (
                <g key={`v-${d.day}`}>
                  <line
                    x1={cx}
                    y1={padT}
                    x2={cx}
                    y2={padT + plotH}
                    stroke="rgba(255,255,255,0.04)"
                    strokeWidth={1}
                  />
                  <line
                    x1={cx}
                    y1={padT + plotH}
                    x2={cx}
                    y2={padT + plotH + 5}
                    stroke="rgba(255,255,255,0.25)"
                    strokeWidth={1.2}
                  />
                </g>
              );
            })}

          {/* Mode: DÍAS */}
          {granularity === 'dias' && (
            <g>
              {dailySeries.map((d, idx) => {
                const stepX = plotW / DAYS_IN_MONTH;
                const barW = Math.min(16, Math.max(10, stepX * 0.56));
                const cx = padL + (d.day - 0.5) * stepX;
                const isHovered = hoveredIndex === idx;
                const h = d.isFuture
                  ? 0
                  : Math.max(d.amount > 0 ? 6 : 0, (d.amount / yConfig.max) * plotH);
                const y = padT + plotH - h;

                return (
                  <g
                    key={d.day}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onClick={() => setHoveredIndex(idx)}
                  >
                    {/* Subtle vertical hover column highlight */}
                    {isHovered && (
                      <rect
                        x={cx - stepX / 2 + 1}
                        y={padT}
                        width={stepX - 2}
                        height={plotH}
                        rx={4}
                        fill="rgba(124, 92, 255, 0.1)"
                      />
                    )}
                    <rect
                      x={cx - stepX / 2}
                      y={padT}
                      width={stepX}
                      height={plotH + 26}
                      fill="transparent"
                    />
                    {!d.isFuture && d.amount > 0 ? (
                      <rect
                        x={cx - barW / 2}
                        y={y}
                        width={barW}
                        height={h}
                        rx={3.5}
                        fill={isHovered ? 'url(#violetBarHoverGrad)' : 'url(#violetBarGrad)'}
                      />
                    ) : (
                      <rect
                        x={cx - barW / 2}
                        y={padT + plotH - 3}
                        width={barW}
                        height={3}
                        rx={1.5}
                        fill={isHovered ? 'rgba(167,139,250,0.45)' : 'rgba(255,255,255,0.1)'}
                      />
                    )}
                  </g>
                );
              })}

              {/* Visible X-Axis Tick Labels */}
              {dailySeries.map((d, idx) => {
                if (!xDayTicks.has(d.day)) return null;
                const stepX = plotW / DAYS_IN_MONTH;
                const cx = padL + (d.day - 0.5) * stepX;
                const isHovered = hoveredIndex === idx;
                return (
                  <text
                    key={`x-${d.day}`}
                    x={cx}
                    y={padT + plotH + 19}
                    textAnchor="middle"
                    className={`text-[11.5px] font-medium tabular-nums ${
                      isHovered ? 'fill-[#C4B5FD] font-semibold' : 'fill-slate-200'
                    }`}
                  >
                    {d.shortDateLabel}
                  </text>
                );
              })}
            </g>
          )}

          {/* Mode: SEMANAS */}
          {granularity === 'semanas' && (
            <g>
              {weeklySeries.map((w, idx) => {
                const stepX = plotW / weeklySeries.length;
                const barW = Math.min(72, stepX * 0.42);
                const cx = padL + (idx + 0.5) * stepX;
                const h = Math.max(8, (w.amount / yConfig.max) * plotH);
                const y = padT + plotH - h;
                const isHovered = hoveredIndex === idx;

                return (
                  <g
                    key={w.label}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onClick={() => setHoveredIndex(idx)}
                  >
                    <rect
                      x={cx - stepX / 2}
                      y={padT}
                      width={stepX}
                      height={plotH + 26}
                      fill="transparent"
                    />
                    <rect
                      x={cx - barW / 2}
                      y={y}
                      width={barW}
                      height={h}
                      rx={6}
                      fill={isHovered ? 'url(#violetBarHoverGrad)' : 'url(#violetBarGrad)'}
                    />
                    <text
                      x={cx}
                      y={y - 8}
                      textAnchor="middle"
                      className="fill-slate-200 text-[11px] font-medium tabular-nums"
                    >
                      {formatCompactAxisCOP(w.amount)}
                    </text>
                    <text
                      x={cx}
                      y={padT + plotH + 19}
                      textAnchor="middle"
                      className={`text-[11.5px] font-medium tabular-nums ${
                        isHovered ? 'fill-[#C4B5FD] font-semibold' : 'fill-slate-200'
                      }`}
                    >
                      {w.label} ({w.rangeLabel})
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* Mode: MES (Acumulado) */}
          {granularity === 'mes' && (
            <g>
              <line
                x1={padL}
                y1={getY(monthlyBudget)}
                x2={svgW - padR}
                y2={getY(monthlyBudget)}
                stroke="#14B88A"
                strokeWidth={1.25}
                strokeDasharray="5 4"
              />
              <text
                x={padL + 6}
                y={getY(monthlyBudget) + 14}
                className="fill-[#14B88A] text-[10.5px] font-medium tabular-nums"
              >
                Presupuesto mensual ({formatCOP(monthlyBudget)})
              </text>

              {cumulativeAreaPath && (
                <path d={cumulativeAreaPath} fill="url(#violetAreaGrad)" />
              )}
              {cumulativeLinePath && (
                <path
                  d={cumulativeLinePath}
                  fill="none"
                  stroke="#9A7DFF"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {dailySeries.map((d, idx) => {
                if (d.isFuture) return null;
                const stepX = plotW / DAYS_IN_MONTH;
                const cx = padL + (d.day - 0.5) * stepX;
                const cy = getY(d.cumulative);
                const isHovered = hoveredIndex === idx;

                return (
                  <g
                    key={d.day}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onClick={() => setHoveredIndex(idx)}
                  >
                    {isHovered && (
                      <line
                        x1={cx}
                        y1={padT}
                        x2={cx}
                        y2={padT + plotH}
                        stroke="rgba(196, 181, 253, 0.35)"
                        strokeWidth={1.25}
                        strokeDasharray="3 3"
                      />
                    )}
                    <rect
                      x={cx - stepX / 2}
                      y={padT}
                      width={stepX}
                      height={plotH + 26}
                      fill="transparent"
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isHovered ? 5.5 : 3}
                      fill={isHovered ? '#FFFFFF' : '#9A7DFF'}
                      stroke="#7C5CFF"
                      strokeWidth={isHovered ? 2.5 : 1}
                    />
                  </g>
                );
              })}

              {dailySeries.map((d, idx) => {
                if (!xDayTicks.has(d.day)) return null;
                const stepX = plotW / DAYS_IN_MONTH;
                const cx = padL + (d.day - 0.5) * stepX;
                const isHovered = hoveredIndex === idx;
                return (
                  <text
                    key={`xm-${d.day}`}
                    x={cx}
                    y={padT + plotH + 19}
                    textAnchor="middle"
                    className={`text-[11.5px] font-medium tabular-nums ${
                      isHovered ? 'fill-[#C4B5FD] font-semibold' : 'fill-slate-200'
                    }`}
                  >
                    {d.shortDateLabel}
                  </text>
                );
              })}
            </g>
          )}

          {/* Visible X-Axis Title */}
          <text
            x={padL + plotW / 2}
            y={svgH - 6}
            textAnchor="middle"
            className="fill-slate-400 text-[11px] font-medium tracking-wide"
          >
            {xAxisTitle}
          </text>
        </svg>
      </div>
    </section>
  );
}
