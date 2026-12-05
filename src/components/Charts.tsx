import React from 'react';
import type { AspectScoreSummary } from '../shared/instrument';

interface AspectRadarChartProps {
  primary: AspectScoreSummary[];
  primaryLabel?: string;
  comparison?: AspectScoreSummary[] | null;
  comparisonLabel?: string;
  size?: number;
}

const SHORT_ASPECT_LABELS: Record<string, string> = {
  A1: '1. Identifikasi Awal',
  A2: '2. Desain Pemb.',
  A3: '3. Kerangka PM',
  A4: '4. Pengalaman Murid',
  A5: '5. Asesmen',
  A6: '6. Keterpaduan',
};

export const AspectRadarChart: React.FC<AspectRadarChartProps> = ({
  primary,
  primaryLabel = 'Dokumen Saat Ini',
  comparison = null,
  comparisonLabel = 'Versi Sebelumnya',
  size = 310,
}) => {
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.31;
  const levels = [25, 50, 75, 100];
  const count = primary.length || 6;

  const getPoint = (index: number, pct: number) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, pct)) / 100) * radius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const toPolygonPoints = (items: AspectScoreSummary[]) =>
    items
      .map((item, idx) => {
        const pt = getPoint(idx, item.percentage);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <div className="flex flex-col items-center">
      <svg
        width="100%"
        viewBox={`0 0 ${size} ${size}`}
        className="max-w-[340px] h-auto overflow-visible"
        role="img"
        aria-label="Grafik Radar Enam Aspek Pembelajaran Mendalam"
      >
        {levels.map((lvl) => {
          const pts = Array.from({ length: count }, (_, idx) => {
            const p = getPoint(idx, lvl);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={lvl}
              points={pts}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth={lvl === 100 ? 1.5 : 1}
            />
          );
        })}

        {primary.map((item, idx) => {
          const outer = getPoint(idx, 100);
          const labelPt = getPoint(idx, 122);
          const anchor =
            Math.abs(labelPt.x - cx) < 12 ? 'middle' : labelPt.x > cx ? 'start' : 'end';
          return (
            <g key={item.aspectId}>
              <line x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="#cbd5e1" strokeWidth={1} />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor={anchor}
                dominantBaseline="middle"
                className="fill-slate-700 text-[10px] font-semibold"
              >
                {SHORT_ASPECT_LABELS[item.aspectId] || item.aspectName}
              </text>
            </g>
          );
        })}

        {comparison && comparison.length === count && (
          <polygon
            points={toPolygonPoints(comparison)}
            fill="rgba(217, 119, 6, 0.14)"
            stroke="#d97706"
            strokeWidth={1.8}
            strokeDasharray="4 3"
          />
        )}

        <polygon
          points={toPolygonPoints(primary)}
          fill="rgba(15, 41, 74, 0.22)"
          stroke="#0f294a"
          strokeWidth={2.2}
        />

        {primary.map((item, idx) => {
          const pt = getPoint(idx, item.percentage);
          return <circle key={item.aspectId} cx={pt.x} cy={pt.y} r={3.5} fill="#0f294a" />;
        })}
      </svg>

      <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-600 mt-1">
        <div className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-xs bg-[#0f294a] inline-block" />
          <span>{primaryLabel}</span>
        </div>
        {comparison && (
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 border-t-2 border-dashed border-amber-600 inline-block" />
            <span>{comparisonLabel}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export interface BarItem {
  label: string;
  value: number;
  maxValue?: number;
  subLabel?: string;
  colorClass?: string;
}

export const HorizontalBarChart: React.FC<{
  items: BarItem[];
  unit?: string;
  emptyText?: string;
}> = ({ items, unit = '', emptyText = 'Belum ada data untuk ditampilkan.' }) => {
  if (items.length === 0) {
    return <p className="text-xs text-slate-500 py-6 text-center">{emptyText}</p>;
  }

  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const max = item.maxValue ?? 100;
        const pct = max > 0 ? Math.min(100, Math.max(0, (item.value / max) * 100)) : 0;
        const barColor =
          item.colorClass ||
          (pct >= 86
            ? 'bg-emerald-600'
            : pct >= 76
              ? 'bg-[#0f294a]'
              : pct >= 60
                ? 'bg-amber-500'
                : 'bg-red-600');
        return (
          <div key={`${item.label}-${idx}`} className="space-y-1">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-slate-800 truncate">{item.label}</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                {item.value.toFixed(2)}
                {unit}
                {item.subLabel ? ` · ${item.subLabel}` : ''}
              </span>
            </div>
            <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const CategoryDistributionChart: React.FC<{
  counts: {
    sangatBaik: number;
    baik: number;
    cukup: number;
    perluPerbaikan: number;
  };
}> = ({ counts }) => {
  const total = counts.sangatBaik + counts.baik + counts.cukup + counts.perluPerbaikan;
  const rows = [
    { label: 'Sangat Baik (86–100)', count: counts.sangatBaik, bar: 'bg-emerald-600', text: 'text-emerald-800' },
    { label: 'Baik (76–85,99)', count: counts.baik, bar: 'bg-[#0f294a]', text: 'text-[#0f294a]' },
    { label: 'Cukup (60–75,99)', count: counts.cukup, bar: 'bg-amber-500', text: 'text-amber-800' },
    { label: 'Perlu Perbaikan (0–59,99)', count: counts.perluPerbaikan, bar: 'bg-red-600', text: 'text-red-800' },
  ];

  return (
    <div className="space-y-3">
      {total > 0 && (
        <div className="h-4 w-full rounded-lg overflow-hidden flex bg-slate-100">
          {rows.map((r) =>
            r.count > 0 ? (
              <div
                key={r.label}
                className={r.bar}
                style={{ width: `${(r.count / total) * 100}%` }}
                title={`${r.label}: ${r.count} dokumen`}
              />
            ) : null
          )}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2.5 pt-1">
        {rows.map((r) => {
          const pct = total > 0 ? ((r.count / total) * 100).toFixed(1) : '0.0';
          return (
            <div key={r.label} className="border border-slate-200 rounded-lg p-2.5 bg-slate-50/70">
              <div className="flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-xs shrink-0 ${r.bar}`} />
                <span className="text-xs font-medium text-slate-700 truncate">{r.label}</span>
              </div>
              <p className={`text-base font-bold tabular-nums mt-1 ${r.text}`}>
                {r.count} <span className="text-xs font-normal text-slate-500">({pct}%)</span>
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const TrendLineChart: React.FC<{
  points: Array<{ label: string; score: number }>;
}> = ({ points }) => {
  if (points.length === 0) {
    return <p className="text-xs text-slate-500 py-8 text-center">Belum ada riwayat nilai telaah.</p>;
  }

  const width = 460;
  const height = 180;
  const padL = 36;
  const padR = 18;
  const padT = 18;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const getX = (idx: number) =>
    points.length === 1 ? padL + plotW / 2 : padL + (idx / (points.length - 1)) * plotW;
  const getY = (val: number) => padT + plotH - (Math.min(100, Math.max(0, val)) / 100) * plotH;

  const pathD = points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(pt.score).toFixed(1)}`)
    .join(' ');

  return (
    <svg
      width="100%"
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-auto"
      role="img"
      aria-label="Grafik Perkembangan Nilai Hasil Telaah"
    >
      {[0, 25, 50, 75, 100].map((tick) => {
        const y = getY(tick);
        return (
          <g key={tick}>
            <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" />
            <text x={padL - 6} y={y + 3} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
              {tick}
            </text>
          </g>
        );
      })}

      <path d={pathD} fill="none" stroke="#0f294a" strokeWidth={2.5} strokeLinejoin="round" />

      {points.map((pt, idx) => {
        const x = getX(idx);
        const y = getY(pt.score);
        return (
          <g key={`${pt.label}-${idx}`}>
            <circle cx={x} cy={y} r={4} fill="#ffffff" stroke="#0f294a" strokeWidth={2.2} />
            <text x={x} y={y - 9} textAnchor="middle" className="fill-slate-800 text-[10px] font-mono font-semibold">
              {pt.score.toFixed(1)}
            </text>
            <text x={x} y={height - 8} textAnchor="middle" className="fill-slate-500 text-[9px]">
              {pt.label.length > 12 ? `${pt.label.slice(0, 12)}…` : pt.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
