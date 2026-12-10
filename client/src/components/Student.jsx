import { useEffect, useMemo, useState } from "react";
import { analyze, letter, riskLabel, THRESHOLD } from "../predict.js";
import {
  getLeaves,
  getRecords,
  saveRecords,
  submitLeave,
  updateProfile
} from "../store.js";
import Predictions from "./Predictions.jsx";
import Skyline3D from "./Skyline3D.jsx";
import { Meter, RiskChip } from "./ui.jsx";
import {
  AreaAnalyticsChart,
  DonutGauge,
  HatchedProgressBar,
  SparklineChart,
  WeeklyHeatmap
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

const buildWeekDays = () => {
  const now = new Date();
  const day = now.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return labels.map((d, i) => {
    const dt = new Date(now);
    dt.setDate(now.getDate() + mondayOffset + i);
    return {
      d,
      n: dt.getDate(),
      iso: dt.toISOString().slice(0, 10),
      isToday: dt.toDateString() === now.toDateString()
    };
  });
};

export default function Student({ user, onUserUpdate, onLogout }) {
  const [tab, setTab] = useState("overview");
  const [mobileNav, setMobileNav] = useState(false);
  const [search, setSearch] = useState("");
  const [chartMode, setChartMode] = useState("gpa");
  const [showNotif, setShowNotif] = useState(false);
  const [records, setRecords] = useState(null);
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ type: "", text: "" });

  const weekDays = useMemo(() => buildWeekDays(), []);
  const [selectedDay, setSelectedDay] = useState(
    () => weekDays.find((x) => x.isToday)?.iso || weekDays[0].iso
  );

  // Task creation state
  const [taskForm, setTaskForm] = useState({
    title: "",
    subject: "",
    due: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
  });
  const [taskFilter, setTaskFilter] = useState("all");

  // Leave submission state
  const [leaveForm, setLeaveForm] = useState({
    subjectCode: "",
    from: new Date().toISOString().slice(0, 10),
    to: new Date().toISOString().slice(0, 10),
    reason: ""
  });

  // Marks & GPA edit states
  const [selectedSubjectCode, setSelectedSubjectCode] = useState("");
  const [newMark, setNewMark] = useState({ label: "", score: "", max: "20" });
  const [newGpa, setNewGpa] = useState({ sem: "", gpa: "" });

  // Profile form state
  const [profileForm, setProfileForm] = useState({
    name: user?.name || "",
    rollNo: user?.studentId || user?.rollNo || "",
    program: user?.program || "",
    semester: String(user?.semester || 4),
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
      const [rec, lvs] = await Promise.all([getRecords(), getLeaves()]);
      setRecords(rec);
      setLeaves(lvs || []);
      if (rec?.subjects?.length) {
        setLeaveForm((f) => ({ ...f, subjectCode: f.subjectCode || rec.subjects[0].code }));
        setTaskForm((f) => ({ ...f, subject: f.subject || rec.subjects[0].code }));
        setSelectedSubjectCode((prev) => prev || rec.subjects[0].code);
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
      rollNo: user?.studentId || user?.rollNo || "",
      program: user?.program || "",
      semester: String(user?.semester || 4)
    }));
  }, [user]);

  const analysis = useMemo(() => {
    if (!records?.subjects?.length) return null;
    return analyze(records);
  }, [records]);

  const subjects = analysis?.subjects || [];
  const filteredSubjects = useMemo(() => {
    if (!search.trim()) return subjects;
    const q = search.toLowerCase();
    return subjects.filter(
      (s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)
    );
  }, [subjects, search]);

  const assignments = records?.assignments || [];
  const filteredAssignments = useMemo(() => {
    let list = assignments;
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (a) => a.title.toLowerCase().includes(q) || (a.subject || "").toLowerCase().includes(q)
      );
    }
    if (taskFilter === "pending") list = list.filter((a) => !a.done);
    if (taskFilter === "done") list = list.filter((a) => a.done);
    return list;
  }, [assignments, search, taskFilter]);

  const totalPresent = subjects.reduce((acc, s) => acc + (s.present || 0), 0);
  const totalClasses = subjects.reduce((acc, s) => acc + (s.total || 0), 0);
  const totalAuthorized = subjects.reduce((acc, s) => acc + (s.authorized || 0), 0);
  const totalCredits = subjects.reduce((acc, s) => acc + (s.credits || 0), 0);
  const attendancePct = analysis ? Number(analysis.overallAtt.toFixed(1)) : 0;

  const doneCount = assignments.filter((a) => a.done).length;
  const completionPct = assignments.length ? Math.round((doneCount / assignments.length) * 100) : 0;

  const notifications = useMemo(() => {
    const items = [];
    subjects
      .filter((s) => s.att.cur < THRESHOLD)
      .forEach((s) =>
        items.push({
          id: `att-${s.code}`,
          level: "bad",
          text: `${s.code} attendance is ${s.att.cur.toFixed(0)}% (below ${THRESHOLD}%)`
        })
      );
    assignments
      .filter((a) => !a.done)
      .slice(0, 3)
      .forEach((a) =>
        items.push({
          id: `due-${a.id}`,
          level: "warn",
          text: `${a.title} (${a.subject}) due ${a.due || "soon"}`
        })
      );
    leaves
      .filter((l) => l.status !== "pending")
      .slice(0, 2)
      .forEach((l) =>
        items.push({
          id: `lv-${l.id}`,
          level: l.status === "approved" ? "ok" : "bad",
          text: `Leave for ${l.subjectCode} (${l.days}d) was ${l.status}`
        })
      );
    return items;
  }, [subjects, assignments, leaves]);

  const persistRecords = async (nextRecords, successMsg) => {
    setSaving(true);
    try {
      const saved = await saveRecords(nextRecords);
      setRecords(saved);
      if (successMsg) flash("ok", successMsg);
    } catch (err) {
      flash("bad", err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogAttendance = async (code, isPresent) => {
    if (!records) return;
    const next = {
      ...records,
      subjects: records.subjects.map((s) => {
        if (s.code !== code) return s;
        const recent = [...(s.recent || []), isPresent ? 1 : 0].slice(-8);
        return {
          ...s,
          present: (s.present || 0) + (isPresent ? 1 : 0),
          total: (s.total || 0) + 1,
          recent
        };
      })
    };
    await persistRecords(next, `Marked ${isPresent ? "Present" : "Absent"} for ${code}.`);
  };

  const handleToggleTask = async (aid) => {
    if (!records) return;
    const next = {
      ...records,
      assignments: records.assignments.map((a) =>
        a.id === aid ? { ...a, done: !a.done } : a
      )
    };
    await persistRecords(next);
  };

  const handleDeleteTask = async (aid) => {
    if (!records) return;
    const next = {
      ...records,
      assignments: records.assignments.filter((a) => a.id !== aid)
    };
    await persistRecords(next, "Assignment removed.");
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!taskForm.title.trim() || !records) return;
    const next = {
      ...records,
      assignments: [
        {
          id: `a_${Date.now()}`,
          title: taskForm.title.trim(),
          subject: taskForm.subject || subjects[0]?.code || "General",
          due: taskForm.due || new Date().toISOString().slice(0, 10),
          done: false
        },
        ...(records.assignments || [])
      ]
    };
    await persistRecords(next, "Activity added to your schedule.");
    setTaskForm((f) => ({ ...f, title: "" }));
  };

  const handleAddMark = async (e) => {
    e.preventDefault();
    if (!records || !selectedSubjectCode || !newMark.label.trim()) return;
    const maxVal = Math.max(1, Number(newMark.max) || 100);
    const scoreVal = Math.min(maxVal, Math.max(0, Number(newMark.score) || 0));
    const next = {
      ...records,
      subjects: records.subjects.map((s) =>
        s.code === selectedSubjectCode
          ? {
              ...s,
              marks: [...(s.marks || []), { label: newMark.label.trim(), max: maxVal, score: scoreVal }]
            }
          : s
      )
    };
    await persistRecords(next, `Added ${newMark.label.trim()} to ${selectedSubjectCode}.`);
    setNewMark({ label: "", score: "", max: "20" });
  };

  const handleDeleteMark = async (code, markIdx) => {
    if (!records) return;
    const next = {
      ...records,
      subjects: records.subjects.map((s) =>
        s.code === code
          ? { ...s, marks: (s.marks || []).filter((_, i) => i !== markIdx) }
          : s
      )
    };
    await persistRecords(next, "Assessment entry removed.");
  };

  const handleAddGpa = async (e) => {
    e.preventDefault();
    if (!records || !newGpa.sem.trim()) return;
    const val = Math.min(10, Math.max(0, Number(newGpa.gpa) || 0));
    const next = {
      ...records,
      gpaHistory: [...(records.gpaHistory || []), { sem: newGpa.sem.trim(), gpa: val }]
    };
    await persistRecords(next, `Added ${newGpa.sem.trim()} GPA (${val}).`);
    setNewGpa({ sem: "", gpa: "" });
  };

  const handleLeaveSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await submitLeave(leaveForm);
      setLeaveForm((f) => ({ ...f, reason: "" }));
      flash("ok", "Leave request submitted to faculty.");
      const lvs = await getLeaves();
      setLeaves(lvs || []);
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
        rollNo: profileForm.rollNo,
        program: profileForm.program,
        semester: Number(profileForm.semester),
        ...(profileForm.newPassword
          ? {
              currentPassword: profileForm.currentPassword,
              newPassword: profileForm.newPassword
            }
          : {})
      });
      onUserUpdate(updated);
      setProfileForm((p) => ({ ...p, currentPassword: "", newPassword: "" }));
      flash("ok", "Profile saved to MongoDB.");
    } catch (err) {
      flash("bad", err.message);
    } finally {
      setSaving(false);
    }
  };

  const firstName = (user?.name || "Student").split(" ")[0];
  const initials = (user?.name || "CP")
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const leaveDaysPreview = (() => {
    const a = new Date(leaveForm.from);
    const b = new Date(leaveForm.to);
    if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()) || b < a) return 0;
    return Math.max(1, Math.round((b - a) / 86400000) + 1);
  })();

  const switchTab = (nextTab) => {
    setTab(nextTab);
    setMobileNav(false);
    setShowNotif(false);
  };

  const activeSubject =
    subjects.find((s) => s.code === selectedSubjectCode) || subjects[0];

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
            <div className="brand-sub">Student Analytics</div>
          </div>
        </div>

        <div>
          <div className="nav-section-label">General</div>
          <nav className="nav-group">
            <button className={`nav-btn ${tab === "overview" ? "active" : ""}`} onClick={() => switchTab("overview")}>
              <Icon path="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              Dashboard
            </button>
            <button className={`nav-btn ${tab === "attendance" ? "active" : ""}`} onClick={() => switchTab("attendance")}>
              <Icon path="M22 12h-4l-3 9L9 3l-3 9H2" />
              Attendance
            </button>
            <button className={`nav-btn ${tab === "marks" ? "active" : ""}`} onClick={() => switchTab("marks")}>
              <Icon path="M12 20V10M18 20V4M6 20v-4" />
              Marks &amp; GPA
            </button>
            <button className={`nav-btn ${tab === "courses" ? "active" : ""}`} onClick={() => switchTab("courses")}>
              <Icon path="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              Classroom &amp; 3D
            </button>
          </nav>
        </div>

        <div>
          <div className="nav-section-label">Intelligence</div>
          <nav className="nav-group">
            <button className={`nav-btn ${tab === "tasks" ? "active" : ""}`} onClick={() => switchTab("tasks")}>
              <Icon path="M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              Assignments
              {assignments.filter((a) => !a.done).length > 0 && (
                <span className="nav-count">{assignments.filter((a) => !a.done).length}</span>
              )}
            </button>
            <button className={`nav-btn ai-glow ${tab === "predictions" ? "active" : ""}`} onClick={() => switchTab("predictions")}>
              <Icon path="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6z" />
              AI Predictions
            </button>
            <button className={`nav-btn ${tab === "leaves" ? "active" : ""}`} onClick={() => switchTab("leaves")}>
              <Icon path="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              Leave Requests
              {leaves.filter((l) => l.status === "pending").length > 0 && (
                <span className="nav-count">{leaves.filter((l) => l.status === "pending").length}</span>
              )}
            </button>
            <button className={`nav-btn ${tab === "profile" ? "active" : ""}`} onClick={() => switchTab("profile")}>
              <Icon path="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />
              Profile
            </button>
          </nav>
        </div>

        <div>
          <div className="nav-section-label">Course Study</div>
          <div className="side-courses">
            {subjects.slice(0, 4).map((sub, i) => {
              const colors = ["#9b72ff", "#ec4899", "#38e2b2", "#ff8a65"];
              return (
                <button
                  key={sub.code}
                  className="course-mini"
                  onClick={() => {
                    setSelectedSubjectCode(sub.code);
                    switchTab("marks");
                  }}
                >
                  <span className="course-dot" style={{ background: colors[i % colors.length] }}>
                    {sub.code.slice(0, 2)}
                  </span>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {sub.name}
                  </span>
                </button>
              );
            })}
          </div>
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
                placeholder="Search subjects, codes, or assignments..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Icon path="M21 21l-4.35-4.35M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z" />
            </div>
          </div>

          <div className="utility-actions">
            <span className="pill-select">
              Sem {user?.semester || 4} • {user?.program || "B.Tech"}
            </span>

            <div style={{ position: "relative" }}>
              <button
                className="icon-circle"
                onClick={() => setShowNotif((v) => !v)}
                title="Notifications"
                aria-label="Notifications"
              >
                <Icon path="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0" />
                {notifications.length > 0 && <span className="notif-dot" />}
              </button>

              {showNotif && (
                <div className="notif-popover">
                  <div className="card-head" style={{ marginBottom: "0.6rem" }}>
                    <strong style={{ fontSize: "0.84rem" }}>Academic Alerts</strong>
                    <span className="small muted">{notifications.length} items</span>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="small muted">You are all caught up.</p>
                  ) : (
                    <div className="agenda-list" style={{ marginBottom: 0 }}>
                      {notifications.map((n) => (
                        <div key={n.id} className="agenda-item" style={{ padding: "0.55rem 0.7rem" }}>
                          <span className="small">{n.text}</span>
                          <span className={`badge badge-${n.level}`}>Alert</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <button className="icon-circle" onClick={() => switchTab("profile")} title="Account Settings">
              <Icon path="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </button>

            <button className="user-pill" onClick={() => switchTab("profile")} style={{ cursor: "pointer" }}>
              <div className="user-avatar">{initials}</div>
              <div style={{ fontSize: "0.78rem", textAlign: "left" }}>
                <div style={{ fontWeight: 700 }}>{user?.name || "Student"}</div>
                <div style={{ color: "var(--muted)", fontSize: "0.68rem", fontFamily: "var(--mono)" }}>
                  {user?.studentId || user?.rollNo || "Roll N/A"}
                </div>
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
          <h1>Hi, {firstName}!</h1>
          <p>
            Roll No: <strong style={{ color: "#cbb5ff" }}>{user?.studentId || "—"}</strong> •{" "}
            {analysis
              ? `Overall attendance ${attendancePct}% • Projected SGPA ${analysis.sgpa.toFixed(2)}`
              : "Loading academic telemetry..."}
          </p>
        </section>

        {loading && !records ? (
          <div className="bento-card">
            <p className="muted">Loading your academic records from MongoDB...</p>
          </div>
        ) : (
          <>
          {tab === "overview" && !analysis && !loading && (
  <div className="bento-card">
    <h2>Academic records are not available yet</h2>
    <p className="muted">
      Your academic dashboard will display attendance, GPA, and performance
      insights once your academic records have been added.
    </p>
    <p className="muted">
      Please contact your faculty if you think your records should already be available.
    </p>
  </div>
)}
            {tab === "overview" && analysis && (
              <div className="stack-lg">
                <div className="bento-top">
                  <div className="bento-card">
                    <div>
                      <div className="card-head">
                        <div className="card-title-group">
                          <span className="title-icon">
                            <Icon path="M22 12h-4l-3 9L9 3l-3 9H2" />
                          </span>
                          <span>Attendance</span>
                        </div>
                        <button className="view-pill" onClick={() => switchTab("attendance")}>
                          View all
                        </button>
                      </div>
                      <div className="big-metric">{attendancePct}%</div>
                      <div className="metric-sub">
                        {totalPresent} of {totalClasses} lectures attended ({totalAuthorized} authorized leave)
                      </div>
                    </div>

                    <HatchedProgressBar
                      present={totalPresent}
                      authorized={totalAuthorized}
                      total={totalClasses}
                    />
                  </div>

                  <div className="spotlight-card" onClick={() => switchTab("predictions")} style={{ cursor: "pointer" }}>
                    <div className="spotlight-title">Campus Intelligence</div>
                    <div className="spotlight-sub">
                      {riskLabel(analysis.overallRisk)} academic risk • Predicted SGPA {analysis.sgpa.toFixed(2)} → Next {analysis.next.toFixed(2)}
                    </div>

                    <div className="spotlight-wave">
                      <svg viewBox="0 0 420 150" width="100%" height="145" preserveAspectRatio="none">
                        <defs>
                          <linearGradient id="ribbon1" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#7c3aed" />
                            <stop offset="50%" stopColor="#ec4899" />
                            <stop offset="100%" stopColor="#fb923c" />
                          </linearGradient>
                          <linearGradient id="ribbon2" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.9" />
                            <stop offset="60%" stopColor="#f472b6" stopOpacity="0.85" />
                            <stop offset="100%" stopColor="#fdba74" stopOpacity="0.95" />
                          </linearGradient>
                        </defs>
                        <path d="M40,150 C90,45 145,25 210,72 C275,118 320,35 385,150 Z" fill="url(#ribbon1)" opacity="0.7" />
                        <path d="M65,150 C115,65 165,40 225,85 C285,130 330,55 375,150 Z" fill="url(#ribbon2)" />
                        <path d="M95,150 C145,85 185,60 235,98 C285,135 320,80 355,150 Z" fill="#fde68a" opacity="0.55" />
                      </svg>
                    </div>
                  </div>

                  <div className="bento-card">
                    <div>
                      <div className="card-head">
                        <span style={{ fontSize: "0.88rem", fontWeight: 700 }}>Schedule &amp; Deadlines</span>
                        <span className="small muted">Sem {user?.semester || 4}</span>
                      </div>

                      <div className="week-strip">
                        {weekDays.map((item) => (
                          <button
                            type="button"
                            key={item.iso}
                            className={`day-pill ${selectedDay === item.iso ? "active" : ""}`}
                            onClick={() => setSelectedDay(item.iso)}
                          >
                            {item.d}
                            <strong>{item.n}</strong>
                          </button>
                        ))}
                      </div>

                      <div className="agenda-list">
                        {assignments.filter((a) => !a.done).slice(0, 2).map((t) => (
                          <div key={t.id} className="agenda-item">
                            <div>
                              <h4>{t.title}</h4>
                              <p>{t.subject || "Coursework"}</p>
                            </div>
                            <span className="agenda-time">{t.due || "Pending"}</span>
                          </div>
                        ))}
                        {assignments.filter((a) => !a.done).length === 0 && (
                          <div className="agenda-item">
                            <div>
                              <h4>All assignments complete</h4>
                              <p>Great momentum this week</p>
                            </div>
                            <span className="badge badge-ok">Done</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <button className="btn-violet-full" onClick={() => switchTab("tasks")}>
                      + Create Activity
                    </button>
                  </div>
                </div>

                <div className="kpi-grid-4">
                  <div className="bento-card kpi-spark">
                    <div className="card-head" style={{ marginBottom: "0.35rem" }}>
                      <span className="muted small" style={{ fontWeight: 600 }}>Current CGPA</span>
                      <button className="view-pill" onClick={() => switchTab("marks")}>History</button>
                    </div>
                    <div className="big-metric">{analysis.cgpaNow.toFixed(2)}</div>
                    <div className="metric-trend">Projected {analysis.cgpaProjected.toFixed(2)}</div>
                    <SparklineChart values={analysis.series} color="#9b72ff" />
                  </div>

                  <div className="bento-card kpi-spark">
                    <div className="card-head" style={{ marginBottom: "0.35rem" }}>
                      <span className="muted small" style={{ fontWeight: 600 }}>Predicted SGPA</span>
                      <RiskChip level={riskLabel(analysis.overallRisk)} />
                    </div>
                    <div className="big-metric">{analysis.sgpa.toFixed(2)}</div>
                    <div className="metric-trend" style={{ color: "var(--teal)" }}>
                      Next sem ≈ {analysis.next.toFixed(2)}
                    </div>
                    <SparklineChart values={subjects.map((s) => s.score)} color="#38e2b2" />
                  </div>

                  <div className="bento-card kpi-donut">
                    <div>
                      <div className="muted small" style={{ fontWeight: 600, marginBottom: "0.35rem" }}>
                        Assignments Done
                      </div>
                      <div className="big-metric">
                        {doneCount}/{assignments.length}
                      </div>
                      <div className="metric-sub">
                        {assignments.length - doneCount} pending deadlines
                      </div>
                    </div>
                    <DonutGauge percent={completionPct} />
                  </div>

                  <div className="bento-card">
                    <div className="card-head" style={{ marginBottom: "0.35rem" }}>
                      <span className="muted small" style={{ fontWeight: 600 }}>Active Subjects</span>
                      <button className="view-pill" onClick={() => switchTab("courses")}>3D View</button>
                    </div>
                    <div className="big-metric">{subjects.length}</div>
                    <div className="metric-sub">{totalCredits} total credits • {leaves.filter((l) => l.status === "pending").length} pending leaves</div>
                    <div className="metric-trend">
                      {subjects.filter((s) => s.att.cur < THRESHOLD).length === 0
                        ? "All subjects >= 75% attendance"
                        : `${subjects.filter((s) => s.att.cur < THRESHOLD).length} subject(s) below 75%`}
                    </div>
                  </div>
                </div>

                <div className="bento-bottom-wide">
                  <div className="bento-card">
                    <div className="card-head">
                      <div>
                        <h2>Academic Performance Analytics</h2>
                        <p className="muted small">
                          {chartMode === "gpa"
                            ? "Semester GPA trajectory with linear forecast"
                            : "Subject-wise marks percentage across current courses"}
                        </p>
                      </div>
                      <div className="seg-toggle">
                        <button
                          className={chartMode === "gpa" ? "active" : ""}
                          onClick={() => setChartMode("gpa")}
                        >
                          GPA Trend
                        </button>
                        <button
                          className={chartMode === "marks" ? "active" : ""}
                          onClick={() => setChartMode("marks")}
                        >
                          Subject Marks
                        </button>
                      </div>
                    </div>

                    {chartMode === "gpa" ? (
                      <AreaAnalyticsChart
                        labels={[...analysis.series.slice(0, -1).map((_, i) => `Sem ${i + 1}`), "Current"]}
                        values={analysis.series}
                        projectedLabel="Next"
                        projected={analysis.next}
                        minVal={4}
                        maxVal={10}
                      />
                    ) : (
                      <AreaAnalyticsChart
                        labels={subjects.map((s) => s.code)}
                        values={subjects.map((s) => Number(s.score.toFixed(1)))}
                        unit="%"
                        minVal={0}
                        maxVal={100}
                      />
                    )}
                  </div>

                  <div className="bento-card">
                    <div className="card-head">
                      <div>
                        <h2>Recent Session Heatmap</h2>
                        <p className="muted small">Last 8 logged classes per subject</p>
                      </div>
                      <button className="view-pill" onClick={() => switchTab("attendance")}>
                        Log Class
                      </button>
                    </div>
                    <WeeklyHeatmap subjects={subjects} />
                  </div>
                </div>
              </div>
            )}

            {tab === "attendance" && (
              <div className="stack-lg">
                <div className="bento-card">
                  <div className="card-head">
                    <div>
                      <h2>Attendance Tracker &amp; Live Logger</h2>
                      <p className="muted small">
                        Log lectures as you attend or miss them — changes persist in MongoDB and recalculate risk immediately.
                      </p>
                    </div>
                    <span className={`badge ${attendancePct >= THRESHOLD ? "badge-ok" : "badge-bad"}`}>
                      Overall {attendancePct}% ({totalPresent}/{totalClasses})
                    </span>
                  </div>

                  <div style={{ overflowX: "auto" }}>
                    <table className="sapphire-table">
                      <thead>
                        <tr>
                          <th>Subject</th>
                          <th>Present / Total</th>
                          <th>Authorized</th>
                          <th>Progress (75% marker)</th>
                          <th>Guidance</th>
                          <th>Log Session</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredSubjects.map((sub) => (
                          <tr key={sub.code}>
                            <td>
                              <div style={{ fontWeight: 700 }}>{sub.name}</div>
                              <div className="muted small">{sub.code} • {sub.credits} cr</div>
                            </td>
                            <td style={{ fontWeight: 700 }}>
                              {sub.present}/{sub.total} ({sub.att.cur.toFixed(1)}%)
                            </td>
                            <td>{sub.authorized || 0}</td>
                            <td style={{ minWidth: "160px" }}>
                              <Meter value={sub.att.cur} />
                            </td>
                            <td className="small">
                              {sub.att.cur >= THRESHOLD ? (
                                <span style={{ color: "var(--teal)" }}>Can miss {sub.att.canMiss}</span>
                              ) : (
                                <span style={{ color: "var(--red)" }}>
                                  {sub.att.reachable ? `Need next ${sub.att.mustAttend}` : "Low — consult faculty"}
                                </span>
                              )}
                            </td>
                            <td>
                              <div style={{ display: "flex", gap: "0.4rem" }}>
                                <button
                                  className="view-pill"
                                  style={{ color: "var(--teal)" }}
                                  disabled={saving}
                                  onClick={() => handleLogAttendance(sub.code, true)}
                                >
                                  + Present
                                </button>
                                <button
                                  className="view-pill"
                                  style={{ color: "var(--red)" }}
                                  disabled={saving}
                                  onClick={() => handleLogAttendance(sub.code, false)}
                                >
                                  + Absent
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {tab === "marks" && analysis && (
              <div className="stack-lg">
                <div className="bento-two">
                  <div className="bento-card">
                    <div className="card-head">
                      <div>
                        <h2>Marks &amp; Assessments</h2>
                        <p className="muted small">Inspect or add quizzes, midterms, and assignment scores</p>
                      </div>
                      <select
                        className="field-input"
                        style={{ width: "auto", padding: "0.45rem 0.75rem" }}
                        value={activeSubject?.code || ""}
                        onChange={(e) => setSelectedSubjectCode(e.target.value)}
                      >
                        {subjects.map((s) => (
                          <option key={s.code} value={s.code}>
                            {s.code} — {s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {activeSubject && (
                      <>
                        <div className="kpi-mini-row">
                          <div className="mini-stat">
                            <span className="muted small">Current Score</span>
                            <strong>{activeSubject.score.toFixed(1)}%</strong>
                          </div>
                          <div className="mini-stat">
                            <span className="muted small">Predicted Grade</span>
                            <strong style={{ color: "var(--violet)" }}>{letter(activeSubject.gp)} ({activeSubject.gp})</strong>
                          </div>
                          <div className="mini-stat">
                            <span className="muted small">Credits</span>
                            <strong>{activeSubject.credits}</strong>
                          </div>
                        </div>

                        <div className="agenda-list" style={{ marginTop: "0.9rem" }}>
                          {(activeSubject.marks || []).map((m, idx) => {
                            const pctVal = m.max ? Math.round((m.score / m.max) * 100) : 0;
                            return (
                              <div key={idx} className="agenda-item">
                                <div>
                                  <h4>{m.label}</h4>
                                  <p>{m.score} / {m.max} marks ({pctVal}%)</p>
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                                  <span className={`badge ${pctVal >= 70 ? "badge-ok" : pctVal >= 50 ? "badge-warn" : "badge-bad"}`}>
                                    {pctVal}%
                                  </span>
                                  <button
                                    type="button"
                                    className="view-pill"
                                    onClick={() => handleDeleteMark(activeSubject.code, idx)}
                                    title="Remove assessment"
                                  >
                                    ✕
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        <form onSubmit={handleAddMark} className="inline-form-3">
                          <input
                            className="field-input"
                            placeholder="Assessment (e.g. Quiz 2)"
                            required
                            value={newMark.label}
                            onChange={(e) => setNewMark({ ...newMark, label: e.target.value })}
                          />
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            className="field-input"
                            placeholder="Score"
                            required
                            value={newMark.score}
                            onChange={(e) => setNewMark({ ...newMark, score: e.target.value })}
                          />
                          <input
                            type="number"
                            min="1"
                            step="1"
                            className="field-input"
                            placeholder="Max"
                            required
                            value={newMark.max}
                            onChange={(e) => setNewMark({ ...newMark, max: e.target.value })}
                          />
                          <button type="submit" className="btn-violet-full" disabled={saving}>
                            Add Score
                          </button>
                        </form>
                      </>
                    )}
                  </div>

                  <div className="bento-card">
                    <div className="card-head">
                      <div>
                        <h2>GPA History &amp; CGPA</h2>
                        <p className="muted small">Historical semesters + live SGPA estimate</p>
                      </div>
                      <span className="badge badge-ok">CGPA {analysis.cgpaNow.toFixed(2)}</span>
                    </div>

                    <AreaAnalyticsChart
                      labels={[...analysis.series.slice(0, -1).map((_, i) => `Sem ${i + 1}`), "Now"]}
                      values={analysis.series}
                      projectedLabel="Next"
                      projected={analysis.next}
                      height={190}
                      minVal={4}
                      maxVal={10}
                    />

                    <div className="agenda-list" style={{ marginTop: "0.9rem" }}>
                      {(records?.gpaHistory || []).map((g, i) => (
                        <div key={i} className="agenda-item">
                          <h4>{g.sem}</h4>
                          <span className="agenda-time">{Number(g.gpa).toFixed(2)} GPA</span>
                        </div>
                      ))}
                    </div>

                    <form onSubmit={handleAddGpa} className="inline-form-2">
                      <input
                        className="field-input"
                        placeholder="Semester (e.g. Sem 4)"
                        required
                        value={newGpa.sem}
                        onChange={(e) => setNewGpa({ ...newGpa, sem: e.target.value })}
                      />
                      <input
                        type="number"
                        min="0"
                        max="10"
                        step="0.01"
                        className="field-input"
                        placeholder="GPA (0-10)"
                        required
                        value={newGpa.gpa}
                        onChange={(e) => setNewGpa({ ...newGpa, gpa: e.target.value })}
                      />
                      <button type="submit" className="btn-violet-full" disabled={saving}>
                        Add Sem
                      </button>
                    </form>
                  </div>
                </div>
              </div>
            )}

            {tab === "courses" && analysis && (
              <div className="stack-lg">
                <div className="bento-card">
                  <div className="card-head">
                    <div>
                      <h2>3D Subject Performance Skyline</h2>
                      <p className="muted small">Interactive WebGL view of attendance height and marks color</p>
                    </div>
                    <span className="pill-select">{subjects.length} Subjects</span>
                  </div>
                  <Skyline3D subjects={subjects} />
                </div>

                <div className="subject-cards-grid">
                  {filteredSubjects.map((s) => (
                    <div key={s.code} className="bento-card">
                      <div className="card-head">
                        <div>
                          <span className="pill-select" style={{ padding: "0.2rem 0.6rem", fontSize: "0.7rem" }}>
                            {s.code} • {s.credits} Credits
                          </span>
                          <h3 style={{ marginTop: "0.5rem", fontSize: "1.02rem" }}>{s.name}</h3>
                        </div>
                        <RiskChip level={riskLabel(s.risk)} />
                      </div>

                      <div className="kpi-mini-row" style={{ marginBottom: "0.8rem" }}>
                        <div className="mini-stat">
                          <span className="muted small">Attendance</span>
                          <strong>{s.att.cur.toFixed(1)}%</strong>
                        </div>
                        <div className="mini-stat">
                          <span className="muted small">Marks</span>
                          <strong>{s.score.toFixed(1)}%</strong>
                        </div>
                        <div className="mini-stat">
                          <span className="muted small">Grade</span>
                          <strong style={{ color: "var(--violet)" }}>{letter(s.gp)}</strong>
                        </div>
                      </div>

                      <Meter value={s.att.cur} />
                      <div style={{ display: "flex", justifyContent: "space-between", marginTop: "0.8rem" }}>
                        <button
                          className="view-pill"
                          onClick={() => {
                            setSelectedSubjectCode(s.code);
                            switchTab("marks");
                          }}
                        >
                          Manage Marks
                        </button>
                        <button
                          className="view-pill"
                          onClick={() => {
                            setLeaveForm((f) => ({ ...f, subjectCode: s.code }));
                            switchTab("leaves");
                          }}
                        >
                          Apply Leave
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === "tasks" && (
              <div className="bento-card">
                <div className="card-head">
                  <div>
                    <h2>Assignments &amp; Deadlines</h2>
                    <p className="muted small">Click any item to toggle completion; synced with MongoDB</p>
                  </div>
                  <div className="seg-toggle">
                    <button className={taskFilter === "all" ? "active" : ""} onClick={() => setTaskFilter("all")}>All</button>
                    <button className={taskFilter === "pending" ? "active" : ""} onClick={() => setTaskFilter("pending")}>Pending</button>
                    <button className={taskFilter === "done" ? "active" : ""} onClick={() => setTaskFilter("done")}>Done</button>
                  </div>
                </div>

                <form onSubmit={handleAddTask} className="inline-form-3" style={{ marginBottom: "1.2rem" }}>
                  <input
                    className="field-input"
                    placeholder="Assignment title or deadline..."
                    required
                    value={taskForm.title}
                    onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  />
                  <select
                    className="field-input"
                    value={taskForm.subject}
                    onChange={(e) => setTaskForm({ ...taskForm, subject: e.target.value })}
                  >
                    {subjects.map((s) => (
                      <option key={s.code} value={s.code}>{s.code} — {s.name}</option>
                    ))}
                    <option value="General">General</option>
                  </select>
                  <input
                    type="date"
                    className="field-input"
                    value={taskForm.due}
                    onChange={(e) => setTaskForm({ ...taskForm, due: e.target.value })}
                  />
                  <button type="submit" className="btn-violet-full" disabled={saving}>
                    + Add Task
                  </button>
                </form>

                <div className="agenda-list">
                  {filteredAssignments.length === 0 ? (
                    <p className="muted small">No assignments match your filter.</p>
                  ) : (
                    filteredAssignments.map((t) => (
                      <div key={t.id} className="agenda-item" style={{ opacity: t.done ? 0.6 : 1 }}>
                        <div
                          style={{ display: "flex", alignItems: "center", gap: "0.75rem", cursor: "pointer", flex: 1 }}
                          onClick={() => handleToggleTask(t.id)}
                        >
                          <span className={`check-box ${t.done ? "checked" : ""}`}>
                            {t.done ? "✓" : ""}
                          </span>
                          <div>
                            <h4 style={{ textDecoration: t.done ? "line-through" : "none" }}>{t.title}</h4>
                            <p>{t.subject || "Coursework"} • Due {t.due || "TBD"}</p>
                          </div>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                          <span className={`badge ${t.done ? "badge-ok" : "badge-warn"}`}>
                            {t.done ? "Completed" : "Pending"}
                          </span>
                          <button
                            type="button"
                            className="view-pill"
                            onClick={() => handleDeleteTask(t.id)}
                            title="Delete assignment"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {tab === "predictions" && analysis && (
              <Predictions user={user} a={analysis} />
            )}

            {tab === "leaves" && (
              <div className="bento-two">
                <div className="bento-card">
                  <div className="card-head">
                    <div>
                      <h2>Apply for Leave</h2>
                      <p className="muted small">Approved leaves automatically credit authorized attendance.</p>
                    </div>
                  </div>
                  <form onSubmit={handleLeaveSubmit} style={{ display: "grid", gap: "0.85rem" }}>
                    <label className="field-label">
                      Subject
                      <select
                        className="field-input"
                        required
                        value={leaveForm.subjectCode}
                        onChange={(e) => setLeaveForm({ ...leaveForm, subjectCode: e.target.value })}
                      >
                        {subjects.map((s) => (
                          <option key={s.code} value={s.code}>{s.code} — {s.name}</option>
                        ))}
                      </select>
                    </label>

                    <div className="form-row-2">
                      <label className="field-label">
                        From Date
                        <input
                          type="date"
                          className="field-input"
                          required
                          value={leaveForm.from}
                          onChange={(e) => setLeaveForm({ ...leaveForm, from: e.target.value })}
                        />
                      </label>
                      <label className="field-label">
                        To Date
                        <input
                          type="date"
                          className="field-input"
                          required
                          value={leaveForm.to}
                          onChange={(e) => setLeaveForm({ ...leaveForm, to: e.target.value })}
                        />
                      </label>
                    </div>

                    <div className="small muted">
                      Duration: <strong style={{ color: "var(--violet)" }}>{leaveDaysPreview} day(s)</strong>
                    </div>

                    <label className="field-label">
                      Reason
                      <textarea
                        rows="3"
                        className="field-input"
                        required
                        placeholder="Describe medical, duty, or academic leave reason..."
                        value={leaveForm.reason}
                        onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                      />
                    </label>

                    <button type="submit" className="btn-violet-full" disabled={saving || leaveDaysPreview === 0}>
                      {saving ? "Submitting..." : "Submit Leave Application"}
                    </button>
                  </form>
                </div>

                <div className="bento-card">
                  <div className="card-head">
                    <h2>Leave Application History</h2>
                    <span className="pill-select">{leaves.length} total</span>
                  </div>
                  {leaves.length === 0 ? (
                    <p className="muted small">No leave applications submitted yet.</p>
                  ) : (
                    <div className="agenda-list">
                      {leaves.map((l) => (
                        <div key={l._id || l.id} className="agenda-item">
                          <div>
                            <h4>{l.subjectCode} • {l.days} day{l.days === 1 ? "" : "s"}</h4>
                            <p>{l.from} to {l.to} — {l.reason}</p>
                          </div>
                          <span className={`badge ${l.status === "approved" ? "badge-ok" : l.status === "rejected" ? "badge-bad" : "badge-warn"}`}>
                            {l.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === "profile" && (
              <div className="bento-two">
                <div className="bento-card">
                  <div className="card-head">
                    <h2>Student Profile</h2>
                    <span className="badge badge-ok">Verified Account</span>
                  </div>

                  <div className="profile-hero">
                    <div className="user-avatar" style={{ width: 56, height: 56, fontSize: "1.15rem" }}>
                      {initials}
                    </div>
                    <div>
                      <h3 style={{ fontSize: "1.15rem" }}>{user?.name}</h3>
                      <p className="muted small">{user?.email}</p>
                      <p className="small" style={{ color: "#cbb5ff", marginTop: "0.2rem" }}>
                        Roll No: {user?.studentId || "—"} • Joined {user?.joined || "—"}
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleProfileSave} style={{ display: "grid", gap: "0.85rem", marginTop: "1.1rem" }}>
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
                      University Roll Number
                      <input
                        className="field-input"
                        required
                        value={profileForm.rollNo}
                        onChange={(e) => setProfileForm({ ...profileForm, rollNo: e.target.value })}
                      />
                    </label>
                    <div className="form-row-2">
                      <label className="field-label">
                        Program
                        <input
                          className="field-input"
                          required
                          value={profileForm.program}
                          onChange={(e) => setProfileForm({ ...profileForm, program: e.target.value })}
                        />
                      </label>
                      <label className="field-label">
                        Semester
                        <select
                          className="field-input"
                          value={profileForm.semester}
                          onChange={(e) => setProfileForm({ ...profileForm, semester: e.target.value })}
                        >
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => (
                            <option key={s} value={String(s)}>Semester {s}</option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div style={{ borderTop: "1px solid var(--border)", paddingTop: "0.85rem", marginTop: "0.25rem" }}>
                      <div className="small muted" style={{ marginBottom: "0.6rem" }}>
                        Optional: Change Password
                      </div>
                      <div className="form-row-2">
                        <label className="field-label">
                          Current Password
                          <input
                            type="password"
                            className="field-input"
                            placeholder="Required only to change"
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
                    </div>

                    <button type="submit" className="btn-violet-full" disabled={saving}>
                      {saving ? "Saving..." : "Save Profile Changes"}
                    </button>
                  </form>
                </div>

                <div className="bento-card">
                  <h2>Academic Summary</h2>
                  <div className="agenda-list" style={{ marginTop: "0.9rem" }}>
                    <div className="agenda-item">
                      <div><h4>University Roll No</h4><p>Official student identifier</p></div>
                      <span className="agenda-time">{user?.studentId || "—"}</span>
                    </div>
                    <div className="agenda-item">
                      <div><h4>Overall Attendance</h4><p>{totalPresent} / {totalClasses} lectures</p></div>
                      <span className="agenda-time">{attendancePct}%</span>
                    </div>
                    <div className="agenda-item">
                      <div><h4>Predicted SGPA</h4><p>Current semester estimate</p></div>
                      <span className="agenda-time">{analysis ? analysis.sgpa.toFixed(2) : "—"}</span>
                    </div>
                    <div className="agenda-item">
                      <div><h4>Current CGPA</h4><p>Across recorded semesters</p></div>
                      <span className="agenda-time">{analysis ? analysis.cgpaNow.toFixed(2) : "—"}</span>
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
