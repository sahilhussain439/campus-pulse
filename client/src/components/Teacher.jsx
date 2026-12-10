import { useEffect, useMemo, useState } from "react";
import { analyze, letter, riskLabel, THRESHOLD } from "../predict.js";
import {
  getLeaves,
  getStudents,
  reviewLeave,
  updateProfile,
  updateStudentRecords
} from "../store.js";
import { Meter, RiskChip } from "./ui.jsx";
import {
  AreaAnalyticsChart,
  DonutGauge,
  HatchedProgressBar,
  SparklineChart
} from "./Charts.jsx";

const Icon = ({ path, size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={path} />
  </svg>
);

export default function Teacher({ user, onUserUpdate, onLogout }) {
  const [tab, setTab] = useState("overview");
  const [mobileNav, setMobileNav] = useState(false);
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState("all");
  const [leaveFilter, setLeaveFilter] = useState("pending");
  const [students, setStudents] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ type: "", text: "" });

  const [profileForm, setProfileForm] = useState({
    name: user?.name || "",
    program: user?.program || "Faculty",
    currentPassword: "",
    newPassword: ""
  });

  const flash = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast((prev) => (prev.text === text ? { type: "", text: "" } : prev)), 4000);
  };

  const refresh = async () => {
    setLoadError("");
    try {
      const [s, l] = await Promise.all([getStudents(), getLeaves()]);
      setStudents(s || []);
      setLeaves(l || []);
      if (s?.length && !selectedStudentId) {
        setSelectedStudentId(s[0].id);
      }
    } catch (err) {
      setLoadError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    setProfileForm((p) => ({
      ...p,
      name: user?.name || "",
      program: user?.program || "Faculty"
    }));
  }, [user]);

  const enrichedStudents = useMemo(() => {
    return students.map((s) => {
      const rec = s.records || { subjects: [], gpaHistory: [], assignments: [] };
      const analysis = rec.subjects?.length ? analyze(rec) : null;
      const totalPresent = (rec.subjects || []).reduce((a, x) => a + (x.present || 0), 0);
      const totalClasses = (rec.subjects || []).reduce((a, x) => a + (x.total || 0), 0);
      const totalAuthorized = (rec.subjects || []).reduce((a, x) => a + (x.authorized || 0), 0);
      const attPct = analysis ? analysis.overallAtt : 0;
      const risk = analysis ? analysis.overallRisk : 0;
      const riskStr = riskLabel(risk);
      return {
        ...s,
        analysis,
        totalPresent,
        totalClasses,
        totalAuthorized,
        attPct,
        risk,
        riskStr
      };
    });
  }, [students]);

  const filteredStudents = useMemo(() => {
    let list = enrichedStudents;
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          (s.studentId || "").toLowerCase().includes(q) ||
          (s.email || "").toLowerCase().includes(q) ||
          (s.program || "").toLowerCase().includes(q)
      );
    }
    if (riskFilter === "at-risk") {
      list = list.filter((s) => s.attPct < THRESHOLD || s.riskStr !== "Low");
    } else if (riskFilter === "good") {
      list = list.filter((s) => s.attPct >= THRESHOLD && s.riskStr === "Low");
    }
    return list;
  }, [enrichedStudents, search, riskFilter]);

  const selectedStudent = useMemo(
    () => enrichedStudents.find((s) => s.id === selectedStudentId) || enrichedStudents[0] || null,
    [enrichedStudents, selectedStudentId]
  );

  const avgAtt = enrichedStudents.length
    ? Number(
        (
          enrichedStudents.reduce((sum, s) => sum + s.attPct, 0) /
          enrichedStudents.length
        ).toFixed(1)
      )
    : 0;

  const avgCgpa = enrichedStudents.length
    ? Number(
        (
          enrichedStudents.reduce((sum, s) => sum + (s.analysis?.cgpaNow || 0), 0) /
          enrichedStudents.length
        ).toFixed(2)
      )
    : 0;

  const atRiskStudents = enrichedStudents.filter(
    (s) => s.attPct < THRESHOLD || s.risk >= 0.3
  );

  const pendingLeaves = leaves.filter((l) => l.status === "pending");
  const filteredLeaves = useMemo(() => {
    if (leaveFilter === "all") return leaves;
    return leaves.filter((l) => l.status === leaveFilter);
  }, [leaves, leaveFilter]);

  const subjectCohortAverages = useMemo(() => {
    const map = new Map();
    enrichedStudents.forEach((st) => {
      (st.analysis?.subjects || []).forEach((sub) => {
        if (!map.has(sub.code)) {
          map.set(sub.code, { code: sub.code, name: sub.name, attSum: 0, scoreSum: 0, count: 0 });
        }
        const entry = map.get(sub.code);
        entry.attSum += sub.att.cur;
        entry.scoreSum += sub.score;
        entry.count += 1;
      });
    });
    return Array.from(map.values()).map((x) => ({
      ...x,
      avgAtt: Number((x.attSum / x.count).toFixed(1)),
      avgScore: Number((x.scoreSum / x.count).toFixed(1))
    }));
  }, [enrichedStudents]);

  const handleReview = async (id, status) => {
    setSaving(true);
    try {
      await reviewLeave(id, status);
      flash("ok", `Leave request ${status}.`);
      await refresh();
    } catch (err) {
      flash("bad", err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleStudentAttendance = async (student, subjectCode, isPresent) => {
    if (!student?.records) return;
    setSaving(true);
    try {
      const nextRecords = {
        ...student.records,
        subjects: student.records.subjects.map((sub) => {
          if (sub.code !== subjectCode) return sub;
          const recent = [...(sub.recent || []), isPresent ? 1 : 0].slice(-8);
          return {
            ...sub,
            present: (sub.present || 0) + (isPresent ? 1 : 0),
            total: (sub.total || 0) + 1,
            recent
          };
        })
      };
      const updated = await updateStudentRecords(student.id, nextRecords);
      setStudents((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      flash("ok", `Updated ${subjectCode} attendance for ${student.name}.`);
    } catch (err) {
      flash("bad", err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleStudentScoreAdjust = async (student, subjectCode, markIdx, delta) => {
    if (!student?.records) return;
    setSaving(true);
    try {
      const nextRecords = {
        ...student.records,
        subjects: student.records.subjects.map((sub) => {
          if (sub.code !== subjectCode) return sub;
          return {
            ...sub,
            marks: (sub.marks || []).map((m, i) =>
              i === markIdx
                ? { ...m, score: Math.min(m.max, Math.max(0, (Number(m.score) || 0) + delta)) }
                : m
            )
          };
        })
      };
      const updated = await updateStudentRecords(student.id, nextRecords);
      setStudents((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
      flash("ok", `Saved mark update for ${student.name} (${subjectCode}).`);
    } catch (err) {
      flash("bad", err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await updateProfile({
        name: profileForm.name,
        program: profileForm.program,
        ...(profileForm.newPassword
          ? {
              currentPassword: profileForm.currentPassword,
              newPassword: profileForm.newPassword
            }
          : {})
      });
      onUserUpdate(updated);
      setProfileForm((p) => ({ ...p, currentPassword: "", newPassword: "" }));
      flash("ok", "Faculty profile updated.");
    } catch (err) {
      flash("bad", err.message);
    } finally {
      setSaving(false);
    }
  };

  const switchTab = (next) => {
    setTab(next);
    setMobileNav(false);
  };

  const initials = (user?.name || "FA")
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const cohortPresentSum = enrichedStudents.reduce((a, s) => a + s.totalPresent, 0);
  const cohortAuthSum = enrichedStudents.reduce((a, s) => a + s.totalAuthorized, 0);
  const cohortTotalSum = enrichedStudents.reduce((a, s) => a + s.totalClasses, 0);
  const goodStandingPct = enrichedStudents.length
    ? Math.round(((enrichedStudents.length - atRiskStudents.length) / enrichedStudents.length) * 100)
    : 100;

  return (
    <div className="sapphire-shell">
      <aside className={`sapphire-side ${mobileNav ? "open" : ""}`}>
        <div className="sapphire-brand">
          <div className="brand-mark">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
              <rect x="3" y="3" width="7" height="7" rx="2" />
              <rect x="14" y="3" width="7" height="7" rx="2" opacity="0.75" />
              <rect x="3" y="14" width="7" height="7" rx="2" opacity="0.75" />
              <rect x="14" y="14" width="7" height="7" rx="2" />
            </svg>
          </div>
          <div>
            <div className="brand-title">Campus Pulse</div>
            <div className="brand-sub">Faculty Console</div>
          </div>
        </div>

        <div>
          <div className="nav-section-label">Cohort Analytics</div>
          <nav className="nav-group">
            <button className={`nav-btn ${tab === "overview" ? "active" : ""}`} onClick={() => switchTab("overview")}>
              <Icon path="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              Cohort Dashboard
            </button>
            <button className={`nav-btn ${tab === "students" ? "active" : ""}`} onClick={() => switchTab("students")}>
              <Icon path="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
              Student Management
            </button>
            <button className={`nav-btn ${tab === "attendance" ? "active" : ""}`} onClick={() => switchTab("attendance")}>
              <Icon path="M22 12h-4l-3 9L9 3l-3 9H2" />
              Attendance Analytics
            </button>
            <button className={`nav-btn ai-glow ${tab === "risk" ? "active" : ""}`} onClick={() => switchTab("risk")}>
              <Icon path="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01" />
              Risk Monitor
              {atRiskStudents.length > 0 && <span className="nav-count">{atRiskStudents.length}</span>}
            </button>
          </nav>
        </div>

        <div>
          <div className="nav-section-label">Operations</div>
          <nav className="nav-group">
            <button className={`nav-btn ${tab === "leaves" ? "active" : ""}`} onClick={() => switchTab("leaves")}>
              <button
  className="icon-circle"
  onClick={() => switchTab("leaves")}
  title="Pending Leaves"
  aria-label="View pending leave requests">
              Leave Approvals
              {pendingLeaves.length > 0 && <span className="nav-count">{pendingLeaves.length}</span>}
            </button>
            <button className={`nav-btn ${tab === "profile" ? "active" : ""}`} onClick={() => switchTab("profile")}>
              <Icon path="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />
              Profile
            </button>
          </nav>
        </div>

        <button className="side-logout" onClick={onLogout}>
          <Icon path="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
          Log out
        </button>
      </aside>

      {mobileNav && <div className="mobile-backdrop" onClick={() => setMobileNav(false)} />}

      <main className="sapphire-main">
        <header className="utility-bar">
          <div style={{ display: "flex", alignItems: "center", gap: "0.7rem", flex: 1, minWidth: 0 }}>
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileNav((v) => !v)}
              aria-label="Toggle navigation"
            >
              <Icon path="M3 12h18M3 6h18M3 18h18" size={18} />
            </button>

            <div className="search-box">
              <input
                type="text"
                aria-label="Search students by name, roll number, or email"
                placeholder="Search students by name, roll number, or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Icon path="M21 21l-4.35-4.35M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z" />
            </div>
          </div>

          <div className="utility-actions">
            <span className="pill-select">{user?.program || "Faculty"}</span>
            <>
              <Icon path="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0" />
              {pendingLeaves.length > 0 && <span className="notif-dot" />}
            </button>
            <button className="user-pill" onClick={() => switchTab("profile")} style={{ cursor: "pointer" }}>
              <div className="user-avatar">{initials}</div>
              <div style={{ fontSize: "0.78rem", textAlign: "left" }}>
                <div style={{ fontWeight: 700 }}>{user?.name || "Faculty"}</div>
                <div style={{ color: "var(--muted)", fontSize: "0.68rem" }}>Faculty Console</div>
              </div>
            </button>
          </div>
        </header>

        {toast.text && (
          <div className={`toast-banner ${toast.type === "bad" ? "alert-error" : "alert-ok"}`}>
            {toast.text}
          </div>
        )}

        {loadError && (
          <div className="alert-error" style={{ marginBottom: "1rem" }}>
            {loadError}{" "}
            <button className="view-pill" onClick={refresh} style={{ marginLeft: "0.6rem" }}>
              Retry
            </button>
          </div>
        )}

        <section className="hero-greeting">
          <h1>Welcome, {user?.name || "Faculty"}!</h1>
          <p>
            Monitoring {enrichedStudents.length} registered student{enrichedStudents.length === 1 ? "" : "s"} •{" "}
            {pendingLeaves.length} pending leave request{pendingLeaves.length === 1 ? "" : "s"}
          </p>
        </section>

        {loading ? (
          <div className="bento-card">
            <p className="muted">Loading cohort records from MongoDB...</p>
          </div>
        ) : (
          <>
            {tab === "overview" && (
              <div className="stack-lg">
                <div className="bento-top">
                  <div className="bento-card">
                    <div>
                      <div className="card-head">
                        <span className="card-title-group">Registered Students</span>
                        <button className="view-pill" onClick={() => switchTab("students")}>
                          Manage
                        </button>
                      </div>
                      <div className="big-metric">{enrichedStudents.length}</div>
                      <div className="metric-sub">
                        {atRiskStudents.length} flagged for academic or attendance risk
                      </div>
                    </div>
                    <HatchedProgressBar
                      present={cohortPresentSum}
                      authorized={cohortAuthSum}
                      total={Math.max(1, cohortTotalSum)}
                    />
                  </div>

                  <div className="spotlight-card" onClick={() => switchTab("risk")} style={{ cursor: "pointer" }}>
                    <div className="spotlight-title">Campus Intelligence</div>
                    <div className="spotlight-sub">
                      {atRiskStudents.length} student{atRiskStudents.length === 1 ? "" : "s"} flagged under risk threshold • Average CGPA {avgCgpa.toFixed(2)}
                    </div>
                    <div className="spotlight-wave">
                      <svg viewBox="0 0 420 140" width="100%" height="135" preserveAspectRatio="none">
                        <defs>
                          <linearGradient id="facRibbon" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#8b5cf6" />
                            <stop offset="50%" stopColor="#ec4899" />
                            <stop offset="100%" stopColor="#fb923c" />
                          </linearGradient>
                        </defs>
                        <path d="M40,140 C100,35 160,25 220,75 C280,120 330,40 385,140 Z" fill="url(#facRibbon)" />
                      </svg>
                    </div>
                  </div>

                  <div className="bento-card kpi-donut" style={{ flexDirection: "column", alignItems: "stretch" }}>
                    <div className="card-head">
                      <span className="card-title-group">Good Standing</span>
                      <button className="view-pill" onClick={() => switchTab("attendance")}>Analytics</button>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem" }}>
                      <div>
                        <div className="big-metric">{avgAtt}%</div>
                        <div className="metric-sub">Cohort mean attendance</div>
                        <div className="metric-trend">Mean CGPA {avgCgpa.toFixed(2)}</div>
                      </div>
                      <DonutGauge percent={goodStandingPct} color="#38e2b2" />
                    </div>
                  </div>
                </div>

                {subjectCohortAverages.length > 0 && (
                  <div className="bento-two">
                    <div className="bento-card">
                      <div className="card-head">
                        <div>
                          <h2>Subject-Wise Cohort Attendance</h2>
                          <p className="muted small">Average attendance across enrolled students</p>
                        </div>
                        <span className="pill-select">{subjectCohortAverages.length} Courses</span>
                      </div>
                      <AreaAnalyticsChart
                        labels={subjectCohortAverages.map((x) => x.code)}
                        values={subjectCohortAverages.map((x) => x.avgAtt)}
                        unit="%"
                        minVal={0}
                        maxVal={100}
                      />
                    </div>

                    <div className="bento-card">
                      <div className="card-head">
                        <h2>Pending Leave Queue</h2>
                        <button className="view-pill" onClick={() => switchTab("leaves")}>
                          View all ({leaves.length})
                        </button>
                      </div>
                      {pendingLeaves.length === 0 ? (
                        <p className="muted small">No pending leave applications right now.</p>
                      ) : (
                        <div className="agenda-list">
                          {pendingLeaves.slice(0, 3).map((l) => {
                            const lid = l._id || l.id;
                            return (
                              <div key={lid} className="agenda-item">
                                <div>
                                  <h4>{l.studentName} • {l.subjectCode}</h4>
                                  <p>{l.from} → {l.to} ({l.days}d) — {l.reason}</p>
                                </div>
                                <div style={{ display: "flex", gap: "0.4rem" }}>
                                  <button
                                    className="view-pill"
                                    style={{ color: "var(--teal)" }}
                                    disabled={saving}
                                    onClick={() => handleReview(lid, "approved")}
                                  >
                                    Approve
                                  </button>
                                  <button
                                    className="view-pill"
                                    style={{ color: "var(--red)" }}
                                    disabled={saving}
                                    onClick={() => handleReview(lid, "rejected")}
                                  >
                                    Reject
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="bento-card">
                  <div className="card-head">
                    <h2>Student Performance Roster</h2>
                    <div className="seg-toggle">
                      <button className={riskFilter === "all" ? "active" : ""} onClick={() => setRiskFilter("all")}>All</button>
                      <button className={riskFilter === "at-risk" ? "active" : ""} onClick={() => setRiskFilter("at-risk")}>At Risk</button>
                      <button className={riskFilter === "good" ? "active" : ""} onClick={() => setRiskFilter("good")}>On Track</button>
                    </div>
                  </div>

                  {filteredStudents.length === 0 ? (
                    <p className="muted small">No student records match your current filter.</p>
                  ) : (
                    <div style={{ overflowX: "auto" }}>
                      <table className="sapphire-table">
                        <thead>
                          <tr>
                            <th>Student</th>
                            <th>Roll No</th>
                            <th>Program / Sem</th>
                            <th>Attendance</th>
                            <th>Pred. SGPA</th>
                            <th>Risk</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredStudents.map((s) => (
                            <tr key={s.id}>
                              <td>
                                <div style={{ fontWeight: 700 }}>{s.name}</div>
                                <div className="muted small">{s.email}</div>
                              </td>
                              <td style={{ fontFamily: "var(--mono)" }}>{s.studentId || "—"}</td>
                              <td>{s.program} • Sem {s.semester}</td>
                              <td style={{ fontWeight: 700 }}>{s.attPct.toFixed(1)}%</td>
                              <td>{s.analysis ? s.analysis.sgpa.toFixed(2) : "—"}</td>
                              <td><RiskChip level={s.riskStr} /></td>
                              <td>
                                <button
                                  className="view-pill"
                                  onClick={() => {
                                    setSelectedStudentId(s.id);
                                    switchTab("students");
                                  }}
                                >
                                  Inspect &amp; Edit
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === "students" && (
              <div className="bento-two">
                <div className="bento-card">
                  <div className="card-head">
                    <h2>Students ({filteredStudents.length})</h2>
                    <span className="pill-select">Select to Manage</span>
                  </div>
                  {filteredStudents.length === 0 ? (
                    <p className="muted small">No registered students found.</p>
                  ) : (
                    <div className="agenda-list">
                      {filteredStudents.map((s) => (
                        <div
                          key={s.id}
                          className={`agenda-item ${selectedStudent?.id === s.id ? "selected-row" : ""}`}
                          style={{ cursor: "pointer" }}
                          onClick={() => setSelectedStudentId(s.id)}
                        >
                          <div>
                            <h4>{s.name} ({s.studentId || "No Roll"})</h4>
                            <p>{s.program} • Sem {s.semester} • Att {s.attPct.toFixed(1)}%</p>
                          </div>
                          <RiskChip level={s.riskStr} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bento-card">
                  {!selectedStudent ? (
                    <p className="muted small">Select a student to monitor and update records.</p>
                  ) : (
                    <>
                      <div className="card-head">
                        <div>
                          <h2>{selectedStudent.name}</h2>
                          <p className="muted small">
                            Roll: {selectedStudent.studentId || "—"} • {selectedStudent.email}
                          </p>
                        </div>
                        <RiskChip level={selectedStudent.riskStr} />
                      </div>

                      <div className="kpi-mini-row" style={{ marginBottom: "1rem" }}>
                        <div className="mini-stat">
                          <span className="muted small">Attendance</span>
                          <strong>{selectedStudent.attPct.toFixed(1)}%</strong>
                        </div>
                        <div className="mini-stat">
                          <span className="muted small">Pred. SGPA</span>
                          <strong>{selectedStudent.analysis?.sgpa.toFixed(2) || "—"}</strong>
                        </div>
                        <div className="mini-stat">
                          <span className="muted small">CGPA</span>
                          <strong>{selectedStudent.analysis?.cgpaNow.toFixed(2) || "—"}</strong>
                        </div>
                      </div>

                      <h3 style={{ fontSize: "0.92rem", marginBottom: "0.65rem" }}>
                        Subject Attendance &amp; Marks (Saves to MongoDB)
                      </h3>
                      <div className="agenda-list">
                        {(selectedStudent.analysis?.subjects || []).map((sub) => (
                          <div key={sub.code} className="agenda-item" style={{ flexDirection: "column", alignItems: "stretch", gap: "0.55rem" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                              <div>
                                <h4>{sub.code} — {sub.name}</h4>
                                <p>
                                  {sub.present}/{sub.total} ({sub.att.cur.toFixed(1)}%) • Marks {sub.score.toFixed(1)}% ({letter(sub.gp)})
                                </p>
                              </div>
                              <div style={{ display: "flex", gap: "0.35rem" }}>
                                <button
                                  className="view-pill"
                                  style={{ color: "var(--teal)" }}
                                  disabled={saving}
                                  onClick={() => handleStudentAttendance(selectedStudent, sub.code, true)}
                                >
                                  + Present
                                </button>
                                <button
                                  className="view-pill"
                                  style={{ color: "var(--red)" }}
                                  disabled={saving}
                                  onClick={() => handleStudentAttendance(selectedStudent, sub.code, false)}
                                >
                                  + Absent
                                </button>
                              </div>
                            </div>

                            <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
                              {(sub.marks || []).map((m, mIdx) => (
                                <div key={mIdx} className="mark-chip">
                                  <span>{m.label}: {m.score}/{m.max}</span>
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => handleStudentScoreAdjust(selectedStudent, sub.code, mIdx, -1)}
                                  >
                                    −
                                  </button>
                                  <button
                                    type="button"
                                    disabled={saving}
                                    onClick={() => handleStudentScoreAdjust(selectedStudent, sub.code, mIdx, 1)}
                                  >
                                    +
                                  </button>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {tab === "attendance" && (
              <div className="stack-lg">
                <div className="bento-card">
                  <div className="card-head">
                    <div>
                      <h2>Cohort Attendance Analytics</h2>
                      <p className="muted small">Subject averages across all {enrichedStudents.length} student(s)</p>
                    </div>
                    <span className="badge badge-ok">Cohort Avg {avgAtt}%</span>
                  </div>

                  {subjectCohortAverages.length === 0 ? (
                    <p className="muted small">No student attendance records available yet.</p>
                  ) : (
                    <div style={{ overflowX: "auto" }}>
                      <table className="sapphire-table">
                        <thead>
                          <tr>
                            <th>Code</th>
                            <th>Subject</th>
                            <th>Avg Attendance</th>
                            <th>Progress (75% Target)</th>
                            <th>Avg Marks</th>
                          </tr>
                        </thead>
                        <tbody>
                          {subjectCohortAverages.map((sub) => (
                            <tr key={sub.code}>
                              <td style={{ fontFamily: "var(--mono)" }}>{sub.code}</td>
                              <td style={{ fontWeight: 700 }}>{sub.name}</td>
                              <td style={{ fontWeight: 700 }}>{sub.avgAtt}%</td>
                              <td style={{ minWidth: "160px" }}>
                                <Meter value={sub.avgAtt} />
                              </td>
                              <td>{sub.avgScore}%</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === "risk" && (
              <div className="stack-lg">
                <div className="kpi-grid-4">
                  <div className="bento-card kpi-spark">
                    <span className="muted small">Total Cohort</span>
                    <div className="big-metric">{enrichedStudents.length}</div>
                    <SparklineChart values={enrichedStudents.map((s) => s.attPct)} color="#9b72ff" />
                  </div>
                  <div className="bento-card kpi-spark">
                    <span className="muted small">Flagged At-Risk</span>
                    <div className="big-metric" style={{ color: atRiskStudents.length ? "var(--red)" : "var(--teal)" }}>
                      {atRiskStudents.length}
                    </div>
                    <span className="metric-sub">Below 75% attendance or elevated logistic risk</span>
                  </div>
                  <div className="bento-card kpi-spark">
                    <span className="muted small">Mean Cohort Attendance</span>
                    <div className="big-metric">{avgAtt}%</div>
                    <span className="metric-sub">Minimum required: {THRESHOLD}%</span>
                  </div>
                  <div className="bento-card kpi-spark">
                    <span className="muted small">Mean CGPA</span>
                    <div className="big-metric">{avgCgpa.toFixed(2)}</div>
                    <span className="metric-sub">Across recorded terms</span>
                  </div>
                </div>

                <div className="bento-card">
                  <div className="card-head">
                    <h2>Academic Risk Monitoring Queue</h2>
                    <span className="pill-select">Sorted by Risk Score</span>
                  </div>
                  {enrichedStudents.length === 0 ? (
                    <p className="muted small">No students to evaluate yet.</p>
                  ) : (
                    <div className="agenda-list">
                      {[...enrichedStudents]
                        .sort((a, b) => b.risk - a.risk)
                        .map((s) => {
                          const lowSubs = (s.analysis?.subjects || []).filter((sub) => sub.att.cur < THRESHOLD);
                          return (
                            <div key={s.id} className="agenda-item">
                              <div>
                                <h4>{s.name} ({s.studentId || "—"})</h4>
                                <p>
                                  Attendance {s.attPct.toFixed(1)}% • Pred. SGPA {s.analysis?.sgpa.toFixed(2) || "—"} •{" "}
                                  {lowSubs.length
                                    ? `Shortage in: ${lowSubs.map((x) => `${x.code} (${x.att.cur.toFixed(0)}%)`).join(", ")}`
                                    : "All subjects above 75% attendance"}
                                </p>
                              </div>
                              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                <RiskChip level={s.riskStr} />
                                <button
                                  className="view-pill"
                                  onClick={() => {
                                    setSelectedStudentId(s.id);
                                    switchTab("students");
                                  }}
                                >
                                  Intervene
                                </button>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === "leaves" && (
              <div className="bento-card">
                <div className="card-head">
                  <div>
                    <h2>Leave Approval &amp; History</h2>
                    <p className="muted small">Approving a leave automatically credits authorized attendance to the student's MongoDB record.</p>
                  </div>
                  <div className="seg-toggle">
                    <button className={leaveFilter === "pending" ? "active" : ""} onClick={() => setLeaveFilter("pending")}>
                      Pending ({pendingLeaves.length})
                    </button>
                    <button className={leaveFilter === "approved" ? "active" : ""} onClick={() => setLeaveFilter("approved")}>
                      Approved
                    </button>
                    <button className={leaveFilter === "rejected" ? "active" : ""} onClick={() => setLeaveFilter("rejected")}>
                      Rejected
                    </button>
                    <button className={leaveFilter === "all" ? "active" : ""} onClick={() => setLeaveFilter("all")}>
                      All
                    </button>
                  </div>
                </div>

                {filteredLeaves.length === 0 ? (
                  <p className="muted small">No leave requests in this category.</p>
                ) : (
                  <div className="agenda-list">
                    {filteredLeaves.map((l) => {
                      const lid = l._id || l.id;
                      return (
                        <div key={lid} className="agenda-item">
                          <div>
                            <h4>
                              {l.studentName || "Student"} {l.studentRollNo ? `(${l.studentRollNo})` : ""} • {l.subjectCode} • {l.days} day{l.days === 1 ? "" : "s"}
                            </h4>
                            <p>{l.from} to {l.to} — {l.reason}</p>
                          </div>
                          {l.status === "pending" ? (
                            <div style={{ display: "flex", gap: "0.5rem" }}>
                              <button
                                className="view-pill"
                                style={{ color: "var(--teal)" }}
                                disabled={saving}
                                onClick={() => handleReview(lid, "approved")}
                              >
                                Approve
                              </button>
                              <button
                                className="view-pill"
                                style={{ color: "var(--red)" }}
                                disabled={saving}
                                onClick={() => handleReview(lid, "rejected")}
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className={`badge ${l.status === "approved" ? "badge-ok" : "badge-bad"}`}>
                              {l.status}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === "profile" && (
              <div className="bento-two">
                <div className="bento-card">
                  <div className="card-head">
                    <h2>Faculty Profile</h2>
                    <span className="badge badge-ok">Authorized Faculty</span>
                  </div>
                  <form onSubmit={handleProfileSave} style={{ display: "grid", gap: "0.85rem" }}>
                    <label className="field-label">
                      Full Name
                      <input
                        className="field-input"
                        required
                        value={profileForm.name}
                        onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                      />
                    </label>
                    <label className="field-label">
                      Department / Program
                      <input
                        className="field-input"
                        required
                        value={profileForm.program}
                        onChange={(e) => setProfileForm({ ...profileForm, program: e.target.value })}
                      />
                    </label>
                    <div className="form-row-2">
                      <label className="field-label">
                        Current Password
                        <input
                          type="password"
                          className="field-input"
                          placeholder="Required to change"
                          value={profileForm.currentPassword}
                          onChange={(e) => setProfileForm({ ...profileForm, currentPassword: e.target.value })}
                        />
                      </label>
                      <label className="field-label">
                        New Password (8+ chars)
                        <input
                          type="password"
                          className="field-input"
                          placeholder="Leave blank to keep"
                          value={profileForm.newPassword}
                          onChange={(e) => setProfileForm({ ...profileForm, newPassword: e.target.value })}
                        />
                      </label>
                    </div>
                    <button type="submit" className="btn-violet-full" disabled={saving}>
                      {saving ? "Saving..." : "Update Faculty Profile"}
                    </button>
                  </form>
                </div>

                <div className="bento-card">
                  <h2>Account Details</h2>
                  <div className="agenda-list" style={{ marginTop: "0.9rem" }}>
                    <div className="agenda-item">
                      <div><h4>Email</h4><p>Faculty login email</p></div>
                      <span className="agenda-time">{user?.email}</span>
                    </div>
                    <div className="agenda-item">
                      <div><h4>Role</h4><p>Permission tier</p></div>
                      <span className="badge badge-ok">Faculty</span>
                    </div>
                    <div className="agenda-item">
                      <div><h4>Joined</h4><p>Account creation date</p></div>
                      <span className="agenda-time">{user?.joined || "—"}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
