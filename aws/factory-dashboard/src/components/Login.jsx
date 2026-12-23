import { DEMO_USERS } from "../data/seed.js";

const ROLE_COLOR = { worker: "#3b82f6", manager: "#f59e0b", owner: "#a855f7" };

export default function Login({ onLogin }) {
  return (
    <div className="login-screen">
      <div className="login-card">
        <h1>🏭 Factory Shift Dashboard</h1>
        <p className="login-sub">Hackathon Demo — pick a login to continue</p>

        <div className="demo-users">
          {DEMO_USERS.map(u => (
            <button
              key={u.email}
              className="user-btn"
              onClick={() => onLogin(u)}
            >
              <div className="user-btn-top">
                <span className="user-name">{u.name}</span>
                <span
                  className="role-pill"
                  style={{ background: ROLE_COLOR[u.role] + "33", color: ROLE_COLOR[u.role] }}
                >
                  {u.role}
                </span>
              </div>
              <span className="user-email">{u.email}</span>
              {u.factory_id && (
                <span className="user-factory">
                  {u.factory_id === "f1" ? "Factory Alpha" : "Factory Beta"}
                </span>
              )}
            </button>
          ))}
        </div>

        <p className="login-note">Phase 2 will replace this with real email sign-in.</p>
      </div>
    </div>
  );
}
