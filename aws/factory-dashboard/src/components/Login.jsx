import { useState } from "react";
import { backend } from "../lib/backend.js";

// Demo password is intentionally public — these are seeded demo accounts only.
const DEMO_PASSWORD = 'DemoPass1!'

// Demo accounts — clicking one signs in with real email auth.
const DEMO_ACCOUNTS = [
  { email: "raj@alpha.com",   name: "Raj Sharma",  role: "worker",  factory: "Factory Alpha" },
  { email: "priya@alpha.com", name: "Priya Nair",  role: "manager", factory: "Factory Alpha" },
  { email: "tom@beta.com",    name: "Tom Okafor",  role: "worker",  factory: "Factory Beta"  },
  { email: "linda@beta.com",  name: "Linda Cruz",  role: "manager", factory: "Factory Beta"  },
  { email: "owner@corp.com",  name: "Sam Patel",   role: "owner",   factory: null            },
];

const ROLE_COLOR = { worker: "#3b82f6", manager: "#f59e0b", owner: "#a855f7" };

export default function Login({ onLogin }) {
  const [mode,     setMode]     = useState("demo"); // "demo" | "manual"
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [error,    setError]    = useState(null);
  const [busy,     setBusy]     = useState(false);

  async function signIn(emailVal, passwordVal) {
    setError(null);
    setBusy(true);
    try {
      const b = backend();

      // Sign in
      const { error: signInErr } = await b.auth.signIn.email({ email: emailVal, password: passwordVal });
      if (signInErr) {
        setError(signInErr.code === "INVALID_EMAIL_OR_PASSWORD"
          ? "Wrong email or password."
          : signInErr.message);
        return;
      }

      // Fetch this user's profile (role + factory_id)
      const { data: rows, error: profileErr } = await b.from("profiles")
        .select("id, email, name, role, factory_id")
        .limit(1);
      if (profileErr) { setError(profileErr.message); return; }

      if (!rows || rows.length === 0) {
        setError("No profile found for this account. Contact an admin.");
        await b.auth.signOut();
        return;
      }

      onLogin(rows[0]);
    } finally {
      setBusy(false);
    }
  }

  async function handleDemoClick(account) {
    await signIn(account.email, DEMO_PASSWORD);
  }

  async function handleManualSubmit(e) {
    e.preventDefault();
    await signIn(email, password);
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <h1>🏭 Factory Shift Dashboard</h1>
        <p className="login-sub">Role-based shift &amp; factory operations powered by AWS Amplify</p>

        <div className="login-tabs">
          <button
            className={`login-tab${mode === "demo" ? " active" : ""}`}
            onClick={() => { setMode("demo"); setError(null); }}
          >
            Demo accounts
          </button>
          <button
            className={`login-tab${mode === "manual" ? " active" : ""}`}
            onClick={() => { setMode("manual"); setError(null); }}
          >
            Sign in manually
          </button>
        </div>

        {mode === "demo" && (
          <>
            <div className="demo-users">
              {DEMO_ACCOUNTS.map(u => (
                <button
                  key={u.email}
                  className="user-btn"
                  disabled={busy}
                  onClick={() => handleDemoClick(u)}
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
                  {u.factory && <span className="user-factory">{u.factory}</span>}
                </button>
              ))}
            </div>
          </>
        )}

        {mode === "manual" && (
          <form className="manual-login-form" onSubmit={handleManualSubmit}>
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              autoComplete="current-password"
            />
            <button type="submit" className="user-btn" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
        )}

        {error && <p className="login-error" style={{ whiteSpace: "pre-wrap" }}>{error}</p>}
        {busy  && <p className="login-note">Signing in…</p>}
      </div>
    </div>
  );
}
