import { useState } from "react";

export default function Auth({ onAuth }) {
  const [isRegister, setIsRegister] = useState(false);
  const [role, setRole] = useState("student");
  const [form, setForm] = useState({ name: "", email: "", password: "", rollNo: "", facultyCode: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const url = isRegister ? "/api/auth/register" : "/api/auth/login";
      const body = isRegister ? { ...form, role } : { email: form.email, password: form.password };
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || "Authentication failed");
      if (data.token) {
        localStorage.setItem("token", data.token);
        localStorage.setItem("cp_token", data.token);
      }
      onAuth(data.user || data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-screen">
      <div className="auth-box">
        <div className="sapphire-brand" style={{ padding: 0, marginBottom: "1.4rem" }}>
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
            <div className="brand-sub">Intelligence OS</div>
          </div>
        </div>

        <h1 style={{ fontSize: "1.55rem", fontWeight: 800, marginBottom: "0.3rem" }}>
          {isRegister ? "Create Account" : "Sign In"}
        </h1>
        <p className="muted small" style={{ marginBottom: "1.3rem" }}>
          {isRegister ? "Join the academic analytics workspace." : "Access your bento dashboard and AI insights."}
        </p>

        {isRegister && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem", marginBottom: "1rem" }}>
            <button
              type="button"
              className={`nav-btn ${role === "student" ? "active" : ""}`} style={{ justifyContent: "center" }} onClick={() => setRole("student")} > Student </button> <button type="button" className={`nav-btn ${role === "teacher" ? "active" : ""}`}
              style={{ justifyContent: "center" }}
              onClick={() => setRole("teacher")}
            >
              Faculty
            </button>
          </div>
        )}

        <form onSubmit={submit} style={{ display: "grid", gap: "0.85rem" }}>
          {isRegister && (
            <label className="field-label">
              Full Name
              <input
                className="field-input"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
          )}
          <label className="field-label">
            Email
            <input
              type="email"
              className="field-input"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>
          <label className="field-label">
            Password
            <input
              type="password"
              className="field-input"
              required
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </label>
          {isRegister && role === "student" && (
            <label className="field-label">
              Roll / Student ID
              <input
                className="field-input"
                required
                placeholder="CP948742"
                value={form.rollNo}
                onChange={(e) => setForm({ ...form, rollNo: e.target.value })}
              />
            </label>
          )}
          {isRegister && role === "teacher" && (
            <label className="field-label">
              Faculty Signup Code
              <input
                type="password"
                className="field-input"
                required
                value={form.facultyCode}
                onChange={(e) => setForm({ ...form, facultyCode: e.target.value })}
              />
            </label>
          )}

          {error && <div className="badge badge-bad" style={{ borderRadius: "10px", padding: "0.6rem" }}>{error}</div>}

          <button type="submit" className="btn-violet-full" disabled={loading} style={{ marginTop: "0.4rem" }}>
            {loading ? "Authenticating..." : isRegister ? "Create Account" : "Enter Workspace"}
          </button>
        </form>

        <div style={{ marginTop: "1.25rem", textAlign: "center", fontSize: "0.8rem", color: "var(--muted)" }}>
          {isRegister ? "Already registered?" : "New to Campus Pulse?"}{" "}
          <button
            type="button"
            onClick={() => { setIsRegister(!isRegister); setError(""); }}
            style={{ background: "none", border: 0, color: "var(--violet)", fontWeight: 700, cursor: "pointer" }}
          >
            {isRegister ? "Sign in" : "Create an account"}
          </button>
        </div>
      </div>
    </main>
  );
}