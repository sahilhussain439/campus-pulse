import { useState } from "react";
import { login, signup } from "../store.js";

const PROGRAMS = [
  "B.Tech CSE",
  "B.Tech AI & ML",
  "B.Tech ECE",
  "BCA",
  "MCA",
  "B.Sc Computer Science",
  "Other"
];

export default function Auth({ onAuth }) {
  const [isSignup, setIsSignup] = useState(false);
  const [role, setRole] = useState("student");
  const [showPw, setShowPw] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    rollNo: "",
    program: "B.Tech CSE",
    customProgram: "",
    semester: "4",
    facultyCode: ""
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (isSignup && form.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (isSignup && role === "student" && !form.rollNo.trim()) {
      setError("Please enter your official university roll number.");
      return;
    }

    setLoading(true);
    try {
      const resolvedProgram =
        form.program === "Other"
          ? form.customProgram.trim() || "B.Tech"
          : form.program;

      const user = isSignup
        ? await signup({
            name: form.name.trim(),
            email: form.email.trim(),
            password: form.password,
            role,
            rollNo: role === "student" ? form.rollNo.trim() : undefined,
            program: role === "teacher" ? (form.customProgram.trim() || "Faculty") : resolvedProgram,
            semester: role === "student" ? Number(form.semester) || 4 : undefined,
            facultyCode: role === "teacher" ? form.facultyCode : undefined
          })
        : await login(form.email.trim(), form.password);

      onAuth(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-screen">
      <div className="auth-layout">
        <section className="auth-showcase">
          <div className="sapphire-brand" style={{ padding: 0 }}>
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
              <div className="brand-sub">Academic Intelligence OS</div>
            </div>
          </div>

          <div className="auth-hero-copy">
            <span className="pill-badge-glow">Predictive Academic Analytics</span>
            <h2>Track attendance, GPA velocity, and academic risk in real time.</h2>
            <p>
              Built for students and faculty to monitor course mastery, forecast semester GPA, manage leaves, and spot shortages early.
            </p>
          </div>

          <div className="auth-preview-card">
            <div className="spotlight-title" style={{ fontSize: "1.15rem" }}>Campus Intelligence</div>
            <div className="spotlight-sub">Live MongoDB Persistence • Risk Modeling • 3D Subject Skyline</div>
            <svg viewBox="0 0 360 95" width="100%" height="88" preserveAspectRatio="none" style={{ marginTop: "0.75rem" }}>
              <defs>
                <linearGradient id="authRibbon" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#7c3aed" />
                  <stop offset="50%" stopColor="#ec4899" />
                  <stop offset="100%" stopColor="#fb923c" />
                </linearGradient>
              </defs>
              <path d="M10,95 C75,18 140,12 195,52 C250,92 300,22 350,95 Z" fill="url(#authRibbon)" opacity="0.75" />
              <path d="M40,95 C100,38 155,28 210,62 C265,94 310,42 340,95 Z" fill="#a78bfa" opacity="0.4" />
            </svg>
          </div>
        </section>

        <section className="auth-box">
          <div className="auth-tabs">
            <button
              type="button"
              className={`auth-tab ${!isSignup ? "active" : ""}`}
              onClick={() => {
                setIsSignup(false);
                setError("");
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`auth-tab ${isSignup ? "active" : ""}`}
              onClick={() => {
                setIsSignup(true);
                setError("");
              }}
            >
              Create Account
            </button>
          </div>

          <h1 style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: "0.25rem", letterSpacing: "-0.02em" }}>
            {isSignup ? "Join Campus Pulse" : "Welcome back"}
          </h1>
          <p className="muted small" style={{ marginBottom: "1.2rem" }}>
            {isSignup
              ? "Register with your official university credentials."
              : "Sign in to access your analytics workspace."}
          </p>

          {isSignup && (
            <div className="role-switcher">
              <button
                type="button"
                className={`role-pill ${role === "student" ? "active" : ""}`}
                onClick={() => {
                  setRole("student");
                  setError("");
                }}
              >
                Student Account
              </button>
              <button
                type="button"
                className={`role-pill ${role === "teacher" ? "active" : ""}`}
                onClick={() => {
                  setRole("teacher");
                  setError("");
                }}
              >
                Faculty Account
              </button>
            </div>
          )}

          <form onSubmit={submit} className="auth-form">
            {isSignup && (
              <label className="field-label">
                Full Name
                <input
                  className="field-input"
                  required
                  placeholder="e.g. Taranjot Singh"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </label>
            )}

            <label className="field-label">
              University Email
              <input
                type="email"
                className="field-input"
                required
                placeholder="name@university.edu"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </label>

            <label className="field-label">
              Password {isSignup && <span className="muted" style={{ fontWeight: 400 }}>(min 8 characters)</span>}
              <div className="pw-wrap">
                <input
                  type={showPw ? "text" : "password"}
                  className="field-input"
                  required
                  minLength={isSignup ? 8 : undefined}
                  placeholder="••••••••"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
                <button
                  type="button"
                  className="pw-toggle"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? "Hide password" : "Show password"}
                >
                  {showPw ? "Hide" : "Show"}
                </button>
              </div>
            </label>

            {isSignup && role === "student" && (
              <>
                <label className="field-label">
                  University Roll Number
                  <input
                    className="field-input"
                    required
                    placeholder="e.g. 2410990123 or CP948742"
                    value={form.rollNo}
                    onChange={(e) => setForm({ ...form, rollNo: e.target.value })}
                  />
                </label>

                <div className="form-row-2">
                  <label className="field-label">
                    Program
                    <select
                      className="field-input"
                      value={form.program}
                      onChange={(e) => setForm({ ...form, program: e.target.value })}
                    >
                      {PROGRAMS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </label>

                  <label className="field-label">
                    Semester
                    <select
                      className="field-input"
                      value={form.semester}
                      onChange={(e) => setForm({ ...form, semester: e.target.value })}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => (
                        <option key={s} value={String(s)}>Semester {s}</option>
                      ))}
                    </select>
                  </label>
                </div>

                {form.program === "Other" && (
                  <label className="field-label">
                    Specify Program
                    <input
                      className="field-input"
                      required
                      placeholder="e.g. B.Tech Data Science"
                      value={form.customProgram}
                      onChange={(e) => setForm({ ...form, customProgram: e.target.value })}
                    />
                  </label>
                )}
              </>
            )}

            {isSignup && role === "teacher" && (
              <>
                <label className="field-label">
                  Department / Faculty Title
                  <input
                    className="field-input"
                    placeholder="e.g. Computer Science & Engineering"
                    value={form.customProgram}
                    onChange={(e) => setForm({ ...form, customProgram: e.target.value })}
                  />
                </label>

                <label className="field-label">
                  Faculty Signup Code
                  <input
                    type="password"
                    className="field-input"
                    required
                    placeholder="Enter authorized faculty code"
                    value={form.facultyCode}
                    onChange={(e) => setForm({ ...form, facultyCode: e.target.value })}
                  />
                </label>
              </>
            )}

            {error && (
              <div className="alert-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="btn-violet-full" disabled={loading} style={{ marginTop: "0.3rem" }}>
              {loading ? "Authenticating..." : isSignup ? "Create Account" : "Enter Workspace"}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
