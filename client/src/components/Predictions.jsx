import { useState } from "react";
import { THRESHOLD, letter, riskLabel, whatIf, summarize } from "../predict.js";
import { Trend, RiskChip, Stat } from "./ui.jsx";

export default function Predictions({ user, a }) {
  const [code, setCode] = useState(a.subjects[0].code);
  const [attend, setAttend] = useState(8);
  const [advice, setAdvice] = useState({ state: "idle", text: "" });
  const s = a.subjects.find((x) => x.code === code);
  const sim = whatIf(s, attend, 10);
  const level = riskLabel(a.overallRisk);

  const askCoach = async () => {
    setAdvice({ state: "loading", text: "" });
    try {
      const r = await fetch("/api/ai-advice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ summary: summarize(user, a) }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "Request failed.");
      setAdvice({ state: "done", text: data.advice });
    } catch (e) {
      setAdvice({ state: "error", text: e.message });
    }
  };

  return (
    <div className="stack">
      <div className="grid stats">
        <Stat label="Overall risk" value={<RiskChip level={level} />} note={`${(a.overallRisk * 100).toFixed(0)}% model score`} />
        <Stat label="Predicted SGPA, this semester" value={a.sgpa.toFixed(2)} note="from marks and attendance" />
        <Stat label="Predicted SGPA, next semester" value={a.next.toFixed(2)} note={`trend ${a.slope >= 0 ? "+" : ""}${a.slope.toFixed(2)} per semester`} />
        <Stat label="CGPA now → projected" value={`${a.cgpaNow.toFixed(2)} → ${a.cgpaProjected.toFixed(2)}`} />
      </div>

      <section className="panel">
        <h3>GPA forecast</h3>
        <Trend
          labels={[...a.series.slice(0, -1).map((_, i) => `S${i + 1}`), "Now"]}
          values={a.series}
          projectedLabel="Next"
          projected={a.next}
        />
        <p className="muted small">Solid line is your history plus this semester's estimate. The dashed segment is the model's forecast: a linear regression blended with your average so one odd semester doesn't swing it.</p>
      </section>

      <section className="panel">
        <h3>Subject forecast</h3>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Subject</th><th>Attendance now</th><th>By semester end</th><th>Predicted marks</th><th>Grade</th><th>Risk</th></tr>
            </thead>
            <tbody>
              {a.subjects.map((x) => (
                <tr key={x.code}>
                  <td>{x.name}</td>
                  <td>{x.att.cur.toFixed(0)}%</td>
                  <td className={x.att.projected < THRESHOLD ? "bad" : ""}>{x.att.projected.toFixed(0)}%</td>
                  <td>{x.predictedPct.toFixed(0)}% <span className="muted small">±{x.band}</span></td>
                  <td>{letter(x.gp)}</td>
                  <td><RiskChip level={riskLabel(x.risk)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid two">
        <section className="panel">
          <h3>What if I skip?</h3>
          <label>Subject
            <select value={code} onChange={(e) => setCode(e.target.value)}>
              {a.subjects.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
            </select>
          </label>
          <label>I attend {attend} of the next 10 classes
            <input type="range" min="0" max="10" value={attend} onChange={(e) => setAttend(+e.target.value)} />
          </label>
          <p className="big">{sim.toFixed(1)}%</p>
          <p className={sim < THRESHOLD ? "bad" : "good"}>
            {sim < THRESHOLD ? `Below the ${THRESHOLD}% requirement.` : `Above the ${THRESHOLD}% requirement.`} You are at {s.att.cur.toFixed(1)}% today.
          </p>
        </section>

        <section className="panel">
          <h3>What the model suggests</h3>
          <ul className="insights">
            {a.insights.map((i, k) => <li key={k} className={"ins-" + i.level}>{i.text}</li>)}
          </ul>
        </section>
      </div>

      <section className="panel">
        <h3>AI coach</h3>
        <p className="muted">Turn these predictions into written advice. This sends a short summary (no email or password) to the server, which asks Claude.</p>
        <button className="btn" onClick={askCoach} disabled={advice.state === "loading"}>
          {advice.state === "loading" ? "Thinking…" : "Get coaching"}
        </button>
        {advice.state === "done" && <p className="advice">{advice.text}</p>}
        {advice.state === "error" && <p className="error" role="alert">{advice.text}</p>}
      </section>
    </div>
  );
}
