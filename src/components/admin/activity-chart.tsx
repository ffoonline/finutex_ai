"use client";

import { useState } from "react";

type Day = { day: string; inbound: number; outbound: number };

/** Validated categorical pair (dataviz validator, light surface): brand blue + brand cyan. */
const SERIES = [
  { key: "inbound" as const, label: "Received", color: "#0077b6" },
  { key: "outbound" as const, label: "Answered", color: "#00c4e0" },
];

function niceMax(value: number) {
  if (value <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s * 4 >= value) ?? pow * 10;
  return step * 4;
}

function label(day: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
}

export function ActivityChart({ data }: { data: Day[] }) {
  const [active, setActive] = useState<number | null>(null);
  const width = 720;
  const height = 220;
  const pad = { top: 12, right: 8, bottom: 26, left: 34 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(1, ...data.flatMap((d) => [d.inbound, d.outbound])));
  const band = innerW / Math.max(1, data.length);
  const barW = Math.min(14, (band - 10) / 2);
  const y = (v: number) => pad.top + innerH - (v / max) * innerH;
  const ticks = [0, max / 4, max / 2, (3 * max) / 4, max];

  const bar = (x: number, value: number, color: string, dim: boolean) => {
    if (value <= 0) return null;
    const top = y(value);
    const h = pad.top + innerH - top;
    const r = Math.min(4, h, barW / 2);
    // 4px rounded data-end, square at the baseline.
    const d = `M${x},${pad.top + innerH} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${pad.top + innerH} Z`;
    return <path d={d} fill={color} opacity={dim ? 0.45 : 1} />;
  };

  const current = active !== null ? data[active] : null;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground" aria-hidden>
        {SERIES.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-[3px]" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
      <div className="relative">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label="Messages received and answered per day, last 14 days" onPointerLeave={() => setActive(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth={1} />
              <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={10} fill="var(--text-muted)">
                {Number.isInteger(t) ? t : t.toFixed(1)}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const x0 = pad.left + i * band + (band - (barW * 2 + 2)) / 2;
            const dim = active !== null && active !== i;
            return (
              <g
                key={d.day}
                tabIndex={0}
                role="button"
                aria-label={`${label(d.day)}: ${d.inbound} received, ${d.outbound} answered`}
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className="outline-none"
              >
                <rect x={pad.left + i * band} y={pad.top} width={band} height={innerH} fill="transparent" />
                {active === i ? <rect x={pad.left + i * band + 2} y={pad.top} width={band - 4} height={innerH} rx={6} fill="var(--accent-soft)" opacity={0.6} /> : null}
                {bar(x0, d.inbound, SERIES[0].color, dim)}
                {bar(x0 + barW + 2, d.outbound, SERIES[1].color, dim)}
                {i % 2 === data.length % 2 || data.length <= 7 ? (
                  <text x={pad.left + i * band + band / 2} y={height - 8} textAnchor="middle" fontSize={10} fill="var(--text-muted)">
                    {label(d.day)}
                  </text>
                ) : null}
              </g>
            );
          })}
          <line x1={pad.left} x2={width - pad.right} y1={pad.top + innerH} y2={pad.top + innerH} stroke="var(--input)" strokeOpacity={0.5} strokeWidth={1} />
        </svg>
        {current && active !== null ? (
          <div
            className="pointer-events-none absolute top-0 z-10 min-w-36 -translate-x-1/2 rounded-lg border border-border bg-surface px-3 py-2 text-xs shadow-[var(--shadow-card)]"
            style={{ left: `${((pad.left + active * band + band / 2) / width) * 100}%` }}
          >
            <p className="mb-1 text-muted-foreground">{label(current.day)}</p>
            {SERIES.map((s) => (
              <p key={s.key} className="flex items-center gap-2">
                <span className="inline-block h-0.5 w-3 rounded" style={{ background: s.color }} />
                <span className="font-semibold text-foreground tabular-nums">{current[s.key]}</span>
                <span className="text-muted-foreground">{s.label.toLowerCase()}</span>
              </p>
            ))}
          </div>
        ) : null}
      </div>
      <details className="mt-3 text-xs">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">View as table</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <thead className="text-muted-foreground">
            <tr><th className="py-1 font-medium">Day</th><th className="py-1 font-medium">Received</th><th className="py-1 font-medium">Answered</th></tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.day} className="border-t border-border"><td className="py-1">{label(d.day)}</td><td>{d.inbound}</td><td>{d.outbound}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
