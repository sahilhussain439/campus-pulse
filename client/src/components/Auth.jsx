import { useState } from "react";
import { login, signup } from "../store.js";

export default function Auth({ onAuth }) {
  const [flipped, setFlipped] = useState(false);
  const [error, setError] = useState("");

  const submit = (fn) => async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    try {
      onAuth(await fn(f));
    } catch (err) {
      setError(err.message);
    }
  };
  const flip = () => { setError(""); setFlipped((v) => !v); };

  return (
    <main className="auth">
      <section className="auth-intro">
        <h1>Campus Pulse</h1>
        <p>See your attendance, your marks, and where both are heading, before the semester decides for you.</p>
      </section>

      <div className={"idcard" + (flipped ? " flipped" : "")}>
        <div className="idcard-inner">
          <form className="face front" onSubmit={submit((f) => login(f.email, f.password))} aria-hidden={flipped}>
            <h2>Log in</h2>
            <label>Email<input name="email" type="email" required autoComplete="email" tabIndex={flipped ? -1 : 0} /></label>
            <label>Password<input name="password" type="password" required autoComplete="current-password" tabIndex={flipped ? -1 : 0} /></label>
            {!flipped && error && <p className="error" role="alert">{error}</p>}
            <button className="btn" tabIndex={flipped ? -1 : 0}>Log in</button>
            <button type="button" className="link" onClick={flip} tabIndex={flipped ? -1 : 0}>New student? Create an account</button>
            <p className="hint">New faculty accounts require the private signup code configured by the administrator.</p>
          </form>

          <form className="face back" onSubmit={submit(signup)} aria-hidden={!flipped}>
            <h2>Create account</h2>
            <label>Account type<select name="role" defaultValue="student" tabIndex={flipped ? 0 : -1}><option value="student">Student</option><option value="teacher">Faculty</option></select></label>
            <label>Faculty signup code (faculty only)<input name="facultyCode" type="password" tabIndex={flipped ? 0 : -1} /></label>
            <label>Full name<input name="name" required tabIndex={flipped ? 0 : -1} /></label>
            <label>Email<input name="email" type="email" required tabIndex={flipped ? 0 : -1} /></label>
            <label>Password<input name="password" type="password" required minLength={8} tabIndex={flipped ? 0 : -1} /></label>
            <div className="row">
              <label>Program<input name="program" defaultValue="B.Tech CSE" tabIndex={flipped ? 0 : -1} /></label>
              <label>Semester<input name="semester" type="number" min="1" max="10" defaultValue="4" tabIndex={flipped ? 0 : -1} /></label>
            </div>
            {flipped && error && <p className="error" role="alert">{error}</p>}
            <button className="btn" tabIndex={flipped ? 0 : -1}>Create account</button>
            <button type="button" className="link" onClick={flip} tabIndex={flipped ? 0 : -1}>Have an account? Log in</button>
          </form>
        </div>
      </div>
    </main>
  );
}
