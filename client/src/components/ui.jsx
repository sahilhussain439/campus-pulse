import { THRESHOLD } from "../predict.js";

export function Stat({ label, value, note }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <strong className="stat-value">{value}</strong>
      {note && <span className="stat-note">{note}</span>}
    </div>
  );
}

export function Meter({ value, marker = THRESHOLD }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="meter" role="img" aria-label={`${v.toFixed(0)} percent`}>
      <div className={"meter-fill" + (v < marker ? " low" : "")} style={{ width: v + "%" }} />
      {marker != null && <div className="meter-mark" style={{ left: marker + "%" }} />}
    </div>
  );
}

export function RiskChip({ level }) {
  return <span className={"chip chip-" + level.toLowerCase()}>{level}</span>;
}

// Line chart of past values with a dashed projected point.
export function Trend({ labels, values, projectedLabel = "Next", projected }) {
  const W = 560, H = 190, P = 34;
  const all = projected != null ? [...values, projected] : values;
  if (all.length < 2) return <p className="muted">Not enough history yet to draw a trend.</p>;
  const lo = Math.floor(Math.min(...all) - 0.5), hi = Math.ceil(Math.max(...all) + 0.5);
  const x = (i) => P + (i * (W - 2 * P)) / (all.length - 1);
  const y = (v) => H - P - ((v - lo) / (hi - lo)) * (H - 2 * P);
  const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const names = projected != null ? [...labels, projectedLabel] : labels;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="trend" role="img" aria-label="Trend chart">
      {[lo, (lo + hi) / 2, hi].map((t) => (
        <g key={t}>
          <line x1={P} x2={W - P} y1={y(t)} y2={y(t)} className="grid" />
          <text x={P - 6} y={y(t) + 4} textAnchor="end" className="axis">{t.toFixed(1)}</text>
        </g>
      ))}
      <polyline points={pts} className="line" fill="none" />
      {projected != null && (
        <line x1={x(values.length - 1)} y1={y(values[values.length - 1])} x2={x(all.length - 1)} y2={y(projected)} className="line-proj" />
      )}
      {all.map((v, i) => (
        <circle key={i} cx={x(i)} cy={y(v)} r="4" className={i >= values.length ? "dot-proj" : "dot"} />
      ))}
      {names.map((n, i) => (
        <text key={i} x={x(i)} y={H - 8} textAnchor="middle" className="axis">{n}</text>
      ))}
    </svg>
  );
}
