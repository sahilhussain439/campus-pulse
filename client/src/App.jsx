import { useEffect, useState } from "react";
import { currentUser, logout } from "./store.js";
import Auth from "./components/Auth.jsx";
import Student from "./components/Student.jsx";
import Teacher from "./components/Teacher.jsx";

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    currentUser()
      .then((u) => {
        if (active) setUser(u);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleLogout = () => {
    logout();
    setUser(null);
  };

  if (checking) {
    return (
      <main className="auth-screen">
        <div className="boot-loader">
          <div className="brand-mark pulse-ring">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="white">
              <rect x="3" y="3" width="7" height="7" rx="2" />
              <rect x="14" y="3" width="7" height="7" rx="2" opacity="0.75" />
              <rect x="3" y="14" width="7" height="7" rx="2" opacity="0.75" />
              <rect x="14" y="14" width="7" height="7" rx="2" />
            </svg>
          </div>
          <div className="boot-text">Initializing Campus Pulse...</div>
        </div>
      </main>
    );
  }

  if (!user) {
    return <Auth onAuth={setUser} />;
  }

  if (user.role === "teacher") {
    return <Teacher user={user} onUserUpdate={setUser} onLogout={handleLogout} />;
  }

  return <Student user={user} onUserUpdate={setUser} onLogout={handleLogout} />;
}
