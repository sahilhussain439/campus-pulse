import { THRESHOLD } from "../predict.js";

export function Stat({ label, value, note, badge }) {
  return (
    <div className="bento-card stat-card">
      <div className="card-head" style={{ marginBottom: "0.45rem" }}>
        <span className="muted small" style={{ fontWeight: 600 }}>{label}</span>
        {badge}
      </div>
      <strong className="big-metric" style={{ fontSize: "1.85rem" }}>{value}</strong>
      {note && <span className="metric-sub" style={{ marginTop: "0.35rem" }}>{note}</span>}
    </div>
  );
}

export function Meter({ value, marker = THRESHOLD }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div className="progress-track" style={{ position: "relative", overflow: "visible" }} role="img" aria-label={`${v.toFixed(0)} percent`}>
      <div className={`progress-fill ${v < marker ? "danger" : ""}`} style={{ width: `${v}%`, transition: "width 0.4s ease" }} />
      {marker != null && (
        <div
          title={`${marker}% threshold`}
          style={{
            position: "absolute",
            left: `${marker}%`,
            top: "-3px",
            bottom: "-3px",
            width: "2px",
            background: "#ffd166",
            borderRadius: "2px"
          }}
        />
      )}
    </div>
  );
}

export function RiskChip({ level }) {
  const lower = String(level || "low").toLowerCase();
  const cls = lower === "low" ? "badge-ok" : lower === "medium" ? "badge-warn" : "badge-bad";
  return <span className={`badge ${cls}`}>{level} Risk</span>;
}
