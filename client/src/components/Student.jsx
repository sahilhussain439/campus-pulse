import { useEffect, useMemo, useState } from "react";
import { getRecords, getLeaves, submitLeave, toggleAssignment } from "../store.js";
import { analyze, riskLabel, letter, THRESHOLD } from "../predict.js";
import { Stat, Meter, RiskChip, Trend } from "./ui.jsx";
import Skyline3D from "./Skyline3D.jsx";
import Predictions from "./Predictions.jsx";

const TABS = [
  ["overview", "Overview"],
  ["attendance", "Attendance"],
  ["performance", "Performance"],
  ["predictions", "AI predictions"],
  ["courses", "Courses & work"],
  ["leave", "Leave applications"],
  ["profile", "Profile"],
];

export default function Student({ user, onLogout }) {
  const [tab, setTab] = useState("overview");
  const [rec, setRec] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [loadError, setLoadError] = useState("");

  const reload = async () => {
    try { const [r, l] = await Promise.all([getRecords(), getLeaves()]); setRec(r); setLeaves(l); setLoadError(""); } catch (e) { setLoadError(e.message); }
  };
  // Pick up faculty decisions made in another tab.
  useEffect(() => {
    reload();
    const timer = setInterval(reload, 15000);
    return () => clearInterval(timer);
  }, []);

  const a = useMemo(() => rec ? analyze(rec) : null, [rec]);
  if (loadError) return <main className="auth"><p className="error">{loadError}</p><button className="btn" onClick={reload}>Retry</button></main>;
  if (!rec || !a) return <main className="auth"><p>Loading your student dashboard…</p></main>;
  const pending = rec.assignments.filter((x) => !x.done).length;

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">Campus Pulse</div>
        <nav>
          {TABS.map(([id, label]) => (
            <button key={id} className={tab === id ? "active" : ""} onClick={() => setTab(id)} aria-current={tab === id}>{label}</button>
          ))}
        </nav>
        <button className="link logout" onClick={onLogout}>Log out</button>
      </aside>

      <main className="main">
        <header className="top">
          <h1>{TABS.find((t) => t[0] === tab)[1]}</h1>
          <span className="muted">{user.name} · {user.studentId}</span>
        </header>

        {tab === "overview" && (
          <div className="stack">
            <div className="grid stats">
              <Stat label="Attendance" value={a.overallAtt.toFixed(1) + "%"} note={a.overallAtt < THRESHOLD ? "below requirement" : "meets requirement"} />
              <Stat label="CGPA" value={a.cgpaNow.toFixed(2)} note={`next semester ≈ ${a.next.toFixed(2)}`} />
              <Stat label="Subjects" value={rec.subjects.length} />
              <Stat label="Pending work" value={pending} />
              <Stat label="Risk outlook" value={<RiskChip level={riskLabel(a.overallRisk)} />} note="see AI predictions" />
            </div>
            <section className="panel">
              <h3>Campus skyline</h3>
              <Skyline3D subjects={a.subjects} />
            </section>
            <section className="panel">
              <h3>Worth knowing</h3>
              <ul className="insights">
                {a.insights.slice(0, 3).map((i, k) => <li key={k} className={"ins-" + i.level}>{i.text}</li>)}
              </ul>
              <button className="link" onClick={() => setTab("predictions")}>Open all predictions</button>
            </section>
          </div>
        )}

        {tab === "attendance" && (
          <section className="panel">
            {a.subjects.map((s) => (
              <div className="row-item" key={s.code}>
                <div className="row-head">
                  <strong>{s.name}</strong>
                  <span className={s.att.cur < THRESHOLD ? "bad" : ""}>{s.att.cur.toFixed(1)}% · {s.present}/{s.total} classes</span>
                </div>
                <Meter value={s.att.cur} />
                {s.authorized > 0 && <p className="muted small">Includes {s.authorized} authorized leave day{s.authorized > 1 ? "s" : ""}.</p>}
              </div>
            ))}
            <p className="muted small">The brass tick marks the {THRESHOLD}% minimum.</p>
          </section>
        )}

        {tab === "performance" && (
          <div className="stack">
            <section className="panel">
              <h3>Marks</h3>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Subject</th>{rec.subjects[0].marks.map((m) => <th key={m.label}>{m.label}</th>)}<th>Total</th><th>Grade (est.)</th></tr></thead>
                  <tbody>
                    {a.subjects.map((s) => (
                      <tr key={s.code}>
                        <td>{s.name}</td>
                        {s.marks.map((m) => <td key={m.label}>{m.score}/{m.max}</td>)}
                        <td>{s.score.toFixed(0)}%</td>
                        <td>{letter(s.gp)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="panel">
              <h3>GPA trend</h3>
              <Trend labels={rec.gpaHistory.map((h) => h.sem.replace("Sem ", "S"))} values={rec.gpaHistory.map((h) => h.gpa)} />
            </section>
          </div>
        )}

        {tab === "predictions" && <Predictions user={user} a={a} />}

        {tab === "courses" && (
          <div className="grid two">
            <section className="panel">
              <h3>Enrolled</h3>
              <ul className="plain">
                {rec.subjects.map((s) => <li key={s.code}><strong>{s.code}</strong> {s.name} <span className="muted">· {s.credits} credits</span></li>)}
              </ul>
            </section>
            <section className="panel">
              <h3>Upcoming work</h3>
              <ul className="plain">
                {[...rec.assignments].sort((x, y) => x.due.localeCompare(y.due)).map((w) => (
                  <li key={w.id}>
                    <label className="check">
                      <input type="checkbox" checked={w.done} onChange={async () => { const updated = await toggleAssignment(user, w.id); setRec(updated); }} />
                      <span className={w.done ? "done" : ""}>{w.title}</span>
                    </label>
                    <span className="muted small">{w.subject} · due {w.due}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        )}

        {tab === "leave" && <Leave user={user} rec={rec} leaves={leaves} onChange={reload} />}

        {tab === "profile" && (
          <section className="panel idprofile">
            <dl>
              <dt>Name</dt><dd>{user.name}</dd>
              <dt>Student ID</dt><dd>{user.studentId}</dd>
              <dt>Email</dt><dd>{user.email}</dd>
              <dt>Program</dt><dd>{user.program}</dd>
              <dt>Semester</dt><dd>{user.semester}</dd>
              <dt>Joined</dt><dd>{user.joined}</dd>
            </dl>
          </section>
        )}
      </main>
    </div>
  );
}

function Leave({ user, rec, leaves, onChange }) {
  const [err, setErr] = useState("");
  const submit = (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form));
    try {
      submitLeave(user, f).then(() => { form.reset(); setErr(""); onChange(); }).catch(x => setErr(x.message));
    } catch (x) {
      setErr(x.message);
    }
  };
  return (
    <div className="grid two">
      <section className="panel">
        <h3>New leave request</h3>
        <form onSubmit={submit} className="form">
          <label>Subject
            <select name="subjectCode" required>
              {rec.subjects.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
            </select>
          </label>
          <div className="row">
            <label>From<input type="date" name="from" required /></label>
            <label>To<input type="date" name="to" required /></label>
          </div>
          <label>Reason<textarea name="reason" rows="3" required /></label>
          {err && <p className="error" role="alert">{err}</p>}
          <button className="btn">Send for approval</button>
        </form>
      </section>
      <section className="panel">
        <h3>Your requests</h3>
        {leaves.length === 0 && <p className="muted">No requests yet. Approved leave counts as authorized attendance.</p>}
        <ul className="plain">
          {leaves.map((l) => (
            <li key={l.id}>
              <strong>{l.subjectCode}</strong> · {l.from} to {l.to} ({l.days} day{l.days > 1 ? "s" : ""})
              <span className={"chip chip-" + l.status}>{l.status}</span>
              <div className="muted small">{l.reason}</div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
