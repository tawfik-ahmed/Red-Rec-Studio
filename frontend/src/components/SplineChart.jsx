import React, { useState } from 'react';
import { formatMoney } from '../i18n';

export function SplineChart({ data = [], lang = 'ar', shapeOnly = false }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const w = 640;
  const h = 210;
  const padX = 36;
  const padY = 26;

  const maxVal = Math.max(
    shapeOnly ? 100 : 10000,
    ...data.map((d) => Math.max(Number(d.expected || 0), Number(d.collected || 0)))
  );

  const pts = data.map((d, i) => {
    const x = data.length > 1 ? padX + (i / (data.length - 1)) * (w - padX * 2) : w / 2;
    const yCol = h - padY - (Number(d.collected || 0) / maxVal) * (h - padY * 2);
    const yExp = h - padY - (Number(d.expected || 0) / maxVal) * (h - padY * 2);
    return { ...d, x, yCol, yExp };
  });

  const buildSmoothPath = (points, yKey) => {
    if (!points.length) return '';
    if (points.length === 1) return `M ${points[0].x} ${points[0][yKey]}`;
    let d = `M ${points[0].x} ${points[0][yKey]}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx = (p0.x + p1.x) / 2;
      d += ` C ${cx} ${p0[yKey]}, ${cx} ${p1[yKey]}, ${p1.x} ${p1[yKey]}`;
    }
    return d;
  };

  const collectedPath = buildSmoothPath(pts, 'yCol');
  const expectedPath = buildSmoothPath(pts, 'yExp');
  const areaPath = pts.length
    ? `${collectedPath} L ${pts[pts.length - 1].x} ${h - padY} L ${pts[0].x} ${h - padY} Z`
    : '';

  const active = hoverIdx !== null ? pts[hoverIdx] : pts[pts.length - 1];

  return (
    <div className="relative w-full select-none">
      {active && !shapeOnly && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <span className="h-2.5 w-2.5 rounded-full bg-[#EF0606] shadow-[0_0_10px_#EF0606]" />
              {lang === 'ar' ? 'المحصّل:' : 'Collected:'}{' '}
              <span className="num-tabular text-[#EF0606]">{formatMoney(active.collected)} EGP</span>
            </span>
            <span className="inline-flex items-center gap-1.5 opacity-70">
              <span className="h-2 w-2 rounded-full bg-[#D3CCC7]" />
              {lang === 'ar' ? 'المستهدف:' : 'Target:'}{' '}
              <span className="num-tabular">{formatMoney(active.expected)} EGP</span>
            </span>
          </div>
          <span className="rounded-full border border-[#D3CCC7]/20 px-2.5 py-0.5 text-[11px] font-medium opacity-80">
            {active.month}
          </span>
        </div>
      )}

      <svg viewBox={`0 0 ${w} ${h}`} className="h-48 w-full overflow-visible">
        <defs>
          <linearGradient id="redrecAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent-red)" stopOpacity="0.38" />
            <stop offset="100%" stopColor="var(--accent-red)" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal dashed guides */}
        {[0.25, 0.5, 0.75, 1].map((ratio, idx) => {
          const y = h - padY - ratio * (h - padY * 2);
          return (
            <line
              key={idx}
              x1={padX}
              x2={w - padX}
              y1={y}
              y2={y}
              stroke="currentColor"
              strokeOpacity="0.08"
              strokeDasharray="4 4"
            />
          );
        })}

        {/* Expected target subtle dashed line */}
        {expectedPath && (
          <path
            d={expectedPath}
            fill="none"
            stroke="#D3CCC7"
            strokeOpacity="0.4"
            strokeWidth="1.75"
            strokeDasharray="5 5"
          />
        )}

        {/* Collected area & glow line */}
        {areaPath && <path d={areaPath} fill="url(#redrecAreaGrad)" />}
        {collectedPath && (
          <path
            d={collectedPath}
            fill="none"
            stroke="var(--accent-red)"
            strokeWidth="3"
            strokeLinecap="round"
          />
        )}

        {/* Interactive nodes */}
        {pts.map((p, idx) => {
          const isHovered = hoverIdx === idx || (hoverIdx === null && idx === pts.length - 1);
          return (
            <g
              key={p.month}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
            >
              {isHovered && (
                <line
                  x1={p.x}
                  x2={p.x}
                  y1={padY}
                  y2={h - padY}
                  stroke="var(--accent-red)"
                  strokeOpacity="0.35"
                  strokeDasharray="3 3"
                />
              )}
              <circle
                cx={p.x}
                cy={p.yCol}
                r={isHovered ? 6.5 : 4}
                fill={isHovered ? 'var(--accent-red)' : '#EFEEE8'}
                stroke="var(--accent-red)"
                strokeWidth="2.5"
              />
              <text
                x={p.x}
                y={h - 4}
                textAnchor="middle"
                className="fill-current text-[10px] opacity-60"
              >
                {p.month.slice(5)}/{p.month.slice(2, 4)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
