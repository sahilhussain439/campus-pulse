import { useEffect, useMemo, useState } from "react";
import { getLeaves, reviewLeave, getStudents } from "../store.js";
import { analyze, riskLabel } from "../predict.js";
import { RiskChip } from "./ui.jsx";

export default function Teacher({ user, onLogout }) {
  const [leaves, setLeaves] = useState([]);
  const [students, setStudents] = useState([]);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);

  const reload = async () => {
    try { const [l, s] = await Promise.all([getLeaves(), getStudents()]); setLeaves(l); setStudents(s); setError(""); setTick((t) => t + 1); } catch (e) { setError(e.message); }
  };
  useEffect(() => {
    reload();
    const timer = setInterval(reload, 15000);
    return () => clearInterval(timer);
  }, []);

  const decide = (id, status) => {
    reviewLeave(id, status).then(reload).catch(e => setError(e.message));
  };

  const roster = useMemo(
    () => students.map((s) => ({ s, a: analyze(s.records) })).sort((x, y) => y.a.overallRisk - x.a.overallRisk),
    [students, tick]
  );
  const pending = leaves.filter((l) => l.status === "pending");
  const done = leaves.filter((l) => l.status !== "pending");

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">Campus Pulse</div>
        <p className="muted small">Faculty view</p>
        <button className="link logout" onClick={onLogout}>Log out</button>
      </aside>
      <main className="main">
        <header className="top">
          <h1>Leave approvals</h1>
          <span className="muted">{user.name}</span>
        </header>
        <div className="stack">
          {error && <p className="error" role="alert">{error}</p>}
          <section className="panel">
            <h3>Waiting for you ({pending.length})</h3>
            {pending.length === 0 && <p className="muted">No pending requests.</p>}
            <ul className="plain">
              {pending.map((l) => (
                <li key={l.id} className="leave-row">
                  <div>
                    <strong>{l.studentName}</strong> · {l.subjectCode} · {l.from} to {l.to} ({l.days} day{l.days > 1 ? "s" : ""})
                    <div className="muted small">{l.reason}</div>
                  </div>
                  <div className="actions">
                    <button className="btn sm" onClick={() => decide(l.id, "approved")}>Approve</button>
                    <button className="btn sm ghost" onClick={() => decide(l.id, "rejected")}>Reject</button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="panel">
            <h3>Students most at risk (AI estimate)</h3>
            {roster.length === 0 && <p className="muted">No students have signed up yet.</p>}
            <div className="table-wrap">
              <table>
                <thead><tr><th>Student</th><th>Attendance</th><th>Predicted SGPA</th><th>Risk</th></tr></thead>
                <tbody>
                  {roster.map(({ s, a }) => (
                    <tr key={s.id}>
                      <td>{s.name} <span className="muted small">{s.studentId}</span></td>
                      <td>{a.overallAtt.toFixed(0)}%</td>
                      <td>{a.sgpa.toFixed(2)}</td>
                      <td><RiskChip level={riskLabel(a.overallRisk)} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel">
            <h3>History</h3>
            {done.length === 0 && <p className="muted">Decisions will show up here.</p>}
            <ul className="plain">
              {done.map((l) => (
                <li key={l.id}>
                  {l.studentName} · {l.subjectCode} · {l.days} day{l.days > 1 ? "s" : ""} <span className={"chip chip-" + l.status}>{l.status}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>
    </div>
  );
}
