import { useId, useState } from "react";

export function SparklineChart({ values = [], color = "#9b72ff", height = 44 }) {
  const uid = useId().replace(/:/g, "");
  if (!values.length) return null;
  const pts = values.length === 1 ? [values[0], values[0]] : values;
  const W = 180;
  const H = height;
  const pad = 4;
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const span = max - min || 1;

  const coords = pts.map((v, i) => ({
    x: pad + (i * (W - pad * 2)) / (pts.length - 1),
    y: H - pad - ((v - min) / span) * (H - pad * 2)
  }));

  const dLine = coords.reduce((acc, p, i) => {
    if (i === 0) return `M ${p.x},${p.y}`;
    const prev = coords[i - 1];
    const cx = (prev.x + p.x) / 2;
    return `${acc} C ${cx},${prev.y} ${cx},${p.y} ${p.x},${p.y}`;
  }, "");

  const dArea = `${dLine} L ${coords[coords.length - 1].x},${H} L ${coords[0].x},${H} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="sparkline-svg" aria-hidden="true">
      <defs>
        <linearGradient id={`sp-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.45" />
          <stop offset="100%" stopColor={color} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={dArea} fill={`url(#sp-${uid})`} />
      <path d={dLine} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function DonutGauge({ percent = 0, size = 72, stroke = 7, color = "#9b72ff" }) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;

  return (
    <div className="donut-wrap" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dashoffset 0.55s ease" }}
        />
      </svg>
      <span className="donut-center">{Math.round(clamped)}%</span>
    </div>
  );
}

export function HatchedProgressBar({ present = 0, authorized = 0, total = 1 }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const safeTotal = Math.max(1, total);
  const regularPresent = Math.max(0, present - authorized);
  const missed = Math.max(0, safeTotal - present);

  const pReg = Math.round((regularPresent / safeTotal) * 100);
  const pAuth = Math.round((authorized / safeTotal) * 100);
  const pMiss = Math.max(0, 100 - pReg - pAuth);

  // Ensure visual legibility even if a segment is 0%
  const w1 = Math.max(12, pReg);
  const w2 = Math.max(8, pAuth || 6);
  const w3 = Math.max(8, pMiss || 6);

  const items = [
    { label: "Regular Present", count: regularPresent, pct: pReg },
    { label: "Authorized Leave", count: authorized, pct: pAuth },
    { label: "Missed Classes", count: missed, pct: pMiss }
  ];

  return (
    <div className="hatch-bar-wrap">
      <div
        className="hatch-tracks"
        style={{ gridTemplateColumns: `${w1}fr ${w2}fr ${w3}fr` }}
      >
        {items.map((item, idx) => (
          <div
            key={item.label}
            className={`hatch-seg-${idx + 1}`}
            onMouseEnter={() => setHoverIdx(idx)}
            onMouseLeave={() => setHoverIdx(null)}
            title={`${item.label}: ${item.count} classes (${item.pct}%)`}
          >
            {hoverIdx === idx && (
              <div className="hatch-tooltip">
                <strong>{item.label}</strong>
                <span>{item.count} lectures ({item.pct}%)</span>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="hatch-labels">
        <span>{pReg}% Regular</span>
        <span>{pAuth}% Leave</span>
        <span>{pMiss}% Missed</span>
      </div>
    </div>
  );
}

export function AreaAnalyticsChart({
  labels = [],
  values = [],
  projectedLabel,
  projected,
  unit = "",
  height = 220,
  minVal,
  maxVal
}) {
  const uid = useId().replace(/:/g, "");
  const [activeIdx, setActiveIdx] = useState(null);

  const allValues = projected != null ? [...values, projected] : values;
  const allLabels = projected != null ? [...labels, projectedLabel || "Next"] : labels;

  if (allValues.length < 2) {
    return <p className="muted small">Not enough data points yet to plot trend analytics.</p>;
  }

  const W = 640;
  const H = height;
  const P_X = 42;
  const P_Y = 26;

  const lo = minVal != null ? minVal : Math.floor((Math.min(...allValues) - 0.5) * 2) / 2;
  const hi = maxVal != null ? maxVal : Math.ceil((Math.max(...allValues) + 0.5) * 2) / 2;
  const range = hi - lo || 1;

  const x = (i) => P_X + (i * (W - 2 * P_X)) / (allValues.length - 1);
  const y = (v) => H - P_Y - ((v - lo) / range) * (H - 2 * P_Y);

  const actualCoords = values.map((v, i) => ({ x: x(i), y: y(v), val: v, label: allLabels[i] }));
  const linePath = actualCoords.reduce((acc, p, i) => {
    if (i === 0) return `M ${p.x},${p.y}`;
    const prev = actualCoords[i - 1];
    const cx = (prev.x + p.x) / 2;
    return `${acc} C ${cx},${prev.y} ${cx},${p.y} ${p.x},${p.y}`;
  }, "");

  const areaPath = `${linePath} L ${actualCoords[actualCoords.length - 1].x},${H - P_Y} L ${actualCoords[0].x},${H - P_Y} Z`;
  const ticks = [lo, lo + range * 0.5, hi];

  return (
    <div className="area-chart-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} className="area-chart-svg" role="img" aria-label="Analytics chart">
        <defs>
          <linearGradient id={`areaGrad-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9b72ff" stopOpacity="0.45" />
            <stop offset="65%" stopColor="#6b46e5" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#6b46e5" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {ticks.map((t, idx) => (
          <g key={idx}>
            <line
              x1={P_X}
              x2={W - P_X}
              y1={y(t)}
              y2={y(t)}
              stroke="rgba(255,255,255,0.06)"
              strokeDasharray="4 4"
            />
            <text x={P_X - 8} y={y(t) + 4} textAnchor="end" className="chart-axis">
              {Number.isInteger(t) ? t : t.toFixed(1)}{unit}
            </text>
          </g>
        ))}

        <path d={areaPath} fill={`url(#areaGrad-${uid})`} />
        <path d={linePath} fill="none" stroke="#9b72ff" strokeWidth="3" strokeLinecap="round" />

        {projected != null && (
          <line
            x1={x(values.length - 1)}
            y1={y(values[values.length - 1])}
            x2={x(allValues.length - 1)}
            y2={y(projected)}
            stroke="#38e2b2"
            strokeWidth="2.5"
            strokeDasharray="6 5"
          />
        )}

        {allValues.map((v, i) => {
          const isProj = i >= values.length;
          const isActive = activeIdx === i;
          return (
            <g
              key={i}
              onMouseEnter={() => setActiveIdx(i)}
              onMouseLeave={() => setActiveIdx(null)}
              style={{ cursor: "pointer" }}
            >
              <circle cx={x(i)} cy={y(v)} r={isActive ? 14 : 10} fill="transparent" />
              <circle
                cx={x(i)}
                cy={y(v)}
                r={isActive ? 6 : 4.5}
                fill={isProj ? "#38e2b2" : "#9b72ff"}
                stroke="#0f1119"
                strokeWidth="2.2"
              />
              {isActive && (
                <g transform={`translate(${Math.min(W - 95, Math.max(45, x(i)))}, ${Math.max(24, y(v) - 18)})`}>
                  <rect x="-42" y="-18" width="84" height="24" rx="7" fill="#1e2235" stroke="rgba(155,114,255,0.55)" />
                  <text x="0" y="-2" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="700">
                    {allLabels[i]}: {Number(v).toFixed(unit === "%" ? 0 : 2)}{unit}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {allLabels.map((lbl, i) => (
          <text key={i} x={x(i)} y={H - 5} textAnchor="middle" className="chart-axis">
            {lbl}
          </text>
        ))}
      </svg>
    </div>
  );
}

export function WeeklyHeatmap({ subjects = [] }) {
  const rows = subjects.slice(0, 4).map((s) => {
    const recent = Array.isArray(s.recent) && s.recent.length ? s.recent : [1, 1, 0, 1, 1, 1, 0, 1];
    // Pad or take last 8 sessions and blend with overall subject attendance level
    const curPct = s.total ? (s.present / s.total) * 100 : 80;
    const cells = recent.slice(-8).map((val) => {
      if (!val) return 0;
      if (curPct >= 85) return 3;
      if (curPct >= 75) return 2;
      return 1;
    });
    return { code: s.code || s.name.slice(0, 5), name: s.name, cells };
  });

  return (
    <div>
      <div className="heatmap-legend">
        <span><i style={{ background: "#1e2130" }} /> Absent</span>
        <span><i style={{ background: "rgba(155,114,255,0.28)" }} /> Warning</span>
        <span><i style={{ background: "rgba(155,114,255,0.58)" }} /> Good</span>
        <span><i style={{ background: "#9b72ff" }} /> Strong</span>
      </div>

      <div style={{ display: "grid", gap: "6px" }}>
        {rows.map((row) => (
          <div key={row.code} className="heatmap-grid" style={{ gridTemplateColumns: `54px repeat(${row.cells.length}, 1fr)` }}>
            <span className="heatmap-row-label" title={row.name}>{row.code}</span>
            {row.cells.map((lvl, idx) => (
              <div
                key={idx}
                className={`heat-cell lvl-${lvl}`}
                title={`${row.name} • Session ${idx + 1}: ${lvl === 0 ? "Absent" : "Present"}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
