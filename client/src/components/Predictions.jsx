
import { useState } from "react";
import { THRESHOLD, letter, riskLabel, whatIf, summarize } from "../predict.js";
import { askAiCoach } from "../store.js";
import { RiskChip, Stat } from "./ui.jsx";
import { AreaAnalyticsChart } from "./Charts.jsx";

export default function Predictions({ user, a }) {
  const [code, setCode] = useState(a.subjects[0]?.code || "");
  const [attend, setAttend] = useState(8);
  const [advice, setAdvice] = useState({ state: "idle", text: "" });

  const s = a.subjects.find((x) => x.code === code) || a.subjects[0];

  const upcomingClasses = 10;
  const sim = s ? whatIf(s, attend, upcomingClasses) : 0;
  const simulatedPresent = s ? s.present + attend : 0;
  const simulatedTotal = s ? s.total + upcomingClasses : 0;

  const level = riskLabel(a.overallRisk);

  const askCoach = async () => {
    setAdvice({ state: "loading", text: "" });
    try {
      const text = await askAiCoach(summarize(user, a));
      setAdvice({ state: "done", text });
    } catch (e) {
      setAdvice({ state: "error", text: e.message });
    }
  };

  if (!s) {
    return (
      <div className="bento-card">
        <p className="muted">
          No subject records available yet for predictive modeling.
        </p>
      </div>
    );
  }

  return (
    <div className="stack-lg">
      <div className="kpi-grid-4">
        <Stat
          label="Academic Risk"
          value={<RiskChip level={level} />}
          note={`${(a.overallRisk * 100).toFixed(0)}% logistic risk score`}
        />
        <Stat
          label="Predicted SGPA (Current)"
          value={a.sgpa.toFixed(2)}
          note="Weighted by credits & attendance"
        />
        <Stat
          label="Forecasted SGPA (Next)"
          value={a.next.toFixed(2)}
          note={`Velocity ${a.slope >= 0 ? "+" : ""}${a.slope.toFixed(2)} / sem`}
        />
        <Stat
          label="CGPA Trajectory"
          value={`${a.cgpaNow.toFixed(2)} → ${a.cgpaProjected.toFixed(2)}`}
          note="Cumulative projected standing"
        />
      </div>

      <section className="bento-card">
        <div className="card-head">
          <div>
            <h2>GPA Trajectory &amp; Linear Forecast</h2>
            <p className="muted small">
              Solid violet curve shows historical + current SGPA; dashed teal
              segment shows next-semester forecast.
            </p>
          </div>
          <span className="pill-select">Regression + Mean Blend</span>
        </div>

        <AreaAnalyticsChart
          labels={[
            ...a.series.slice(0, -1).map((_, i) => `Sem ${i + 1}`),
            "Current",
          ]}
          values={a.series}
          projectedLabel="Next Sem"
          projected={a.next}
          minVal={4}
          maxVal={10}
        />
      </section>

      <section className="bento-card">
        <div className="card-head">
          <h2>Subject-Wise Predictive Matrix</h2>
          <span className="muted small">75% attendance requirement</span>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table className="sapphire-table">
            <thead>
              <tr>
                <th>Subject</th>
                <th>Current Att.</th>
                <th>Projected End</th>
                <th>Predicted Marks</th>
                <th>Est. Grade</th>
                <th>Buffer / Needed</th>
                <th>Risk</th>
              </tr>
            </thead>

            <tbody>
              {a.subjects.map((x) => (
                <tr key={x.code}>
                  <td>
                    <div style={{ fontWeight: 700 }}>{x.name}</div>
                    <div className="muted small">
                      {x.code} • {x.credits} cr
                    </div>
                  </td>

                  <td>{x.att.cur.toFixed(1)}%</td>

                  <td
                    style={{
                      color:
                        x.att.projected < THRESHOLD
                          ? "var(--red)"
                          : "var(--teal)",
                      fontWeight: 700,
                    }}
                  >
                    {x.att.projected.toFixed(1)}%
                  </td>

                  <td>
                    {x.predictedPct.toFixed(0)}%
                    <span className="muted small"> ±{x.band}%</span>
                  </td>

                  <td style={{ fontWeight: 800, color: "#cbb5ff" }}>
                    {letter(x.gp)}
                  </td>

                  <td className="small">
                    {x.att.cur >= THRESHOLD
                      ? `Can miss ${x.att.canMiss}`
                      : x.att.reachable
                        ? `Attend next ${x.att.mustAttend}`
                        : "Condonation needed"}
                  </td>

                  <td>
                    <RiskChip level={riskLabel(x.risk)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="bento-two">
        <section
          className="spotlight-card"
          style={{
            padding: "1.65rem",
            textAlign: "left",
            alignItems: "stretch",
          }}
        >
          <div className="card-head" style={{ marginBottom: "0.6rem" }}>
            <span className="spotlight-title" style={{ fontSize: "1.2rem" }}>
              What-If Attendance Simulator
            </span>

            <span
              className={`badge ${
                sim >= THRESHOLD ? "badge-ok" : "badge-bad"
              }`}
            >
              {sim >= THRESHOLD ? "Eligible" : "Below 75%"}
            </span>
          </div>

          <label className="field-label" style={{ marginTop: "0.4rem" }}>
            Select Subject
            <select
              className="field-input"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            >
              {a.subjects.map((x) => (
                <option key={x.code} value={x.code}>
                  {x.code} — {x.name}
                </option>
              ))}
            </select>
          </label>

          <div style={{ marginTop: "1rem" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "0.82rem",
                marginBottom: "0.4rem",
              }}
            >
              <span className="muted">
                If I attend next{" "}
                <strong>{attend} of {upcomingClasses}</strong> classes
              </span>
              <strong style={{ color: "var(--violet)" }}>
                {attend}/{upcomingClasses}
              </strong>
            </div>

            <input
              type="range"
              min="0"
              max={upcomingClasses}
              value={attend}
              aria-label="Number of upcoming classes to attend"
              onChange={(e) => setAttend(Number(e.target.value))}
              style={{ width: "100%", accentColor: "var(--violet)" }}
            />
          </div>

          <div style={{ marginTop: "1.2rem" }}>
            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: "0.9rem",
              }}
            >
              <span
                className="big-metric"
                style={{
                  color:
                    sim < THRESHOLD ? "var(--red)" : "var(--teal)",
                }}
              >
                {sim.toFixed(1)}%
              </span>

              <span className="small muted">
                Predicted attendance
              </span>
            </div>

            <div
              className="muted small"
              style={{ marginTop: "0.8rem", lineHeight: 1.8 }}
            >
              <strong>Calculation breakdown</strong>

              <div>
                Classes attended: {s.present} + {attend} = {simulatedPresent}
              </div>

              <div>
                Total classes: {s.total} + {upcomingClasses} = {simulatedTotal}
              </div>

              <div>
                Final attendance: ({simulatedPresent}/{simulatedTotal}) × 100
              </div>
            </div>

            <div className="small muted" style={{ marginTop: "0.5rem" }}>
              Current attendance: {s.att.cur.toFixed(1)}%
            </div>
          </div>
        </section>

        <section className="bento-card">
          <div className="card-head">
            <h2>Actionable AI Insights</h2>
            <span className="view-pill">On-Device ML</span>
          </div>

          <ul className="insights-list">
            {a.insights.map((ins, k) => (
              <li key={k} className={`insight-item ins-${ins.level}`}>
                <span
                  className={`badge ${
                    ins.level === "high"
                      ? "badge-bad"
                      : ins.level === "medium"
                        ? "badge-warn"
                        : "badge-ok"
                  }`}
                >
                  {ins.level.toUpperCase()}
                </span>
                <span>{ins.text}</span>
              </li>
            ))}
          </ul>

          <div
            style={{
              marginTop: "1.1rem",
              paddingTop: "1rem",
              borderTop: "1px solid var(--border)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "0.75rem",
                flexWrap: "wrap",
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>
                  Optional External AI Coach
                </div>
                <div className="muted small">
                  Generates personalized study steps when `ANTHROPIC_API_KEY`
                  is configured.
                </div>
              </div>

              <button
                className="view-pill"
                onClick={askCoach}
                disabled={advice.state === "loading"}
                style={{
                  color: "#fff",
                  borderColor: "var(--border-hover)",
                }}
              >
                {advice.state === "loading"
                  ? "Generating..."
                  : "Get AI Coaching"}
              </button>
            </div>

            {advice.state === "done" && (
              <div className="advice-box" style={{ marginTop: "0.75rem" }}>
                {advice.text}
              </div>
            )}

            {advice.state === "error" && (
              <div
                className="alert-warn"
                style={{ marginTop: "0.75rem" }}
                role="alert"
              >
                {advice.text}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
