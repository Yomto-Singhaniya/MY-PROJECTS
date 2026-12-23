import { FACTORIES } from "../data/seed.js";

const ROLE_COLOR = { worker: "#3b82f6", manager: "#f59e0b", owner: "#a855f7" };

export default function Sidebar({ user, activeFactory, setActiveFactory, activeView, setActiveView, onLogout, open }) {
  const factories = user.role === "owner" ? FACTORIES : FACTORIES.filter(f => f.id === user.factory_id);
  const views = ["machines", "charts", "alerts", "handover"];

  return (
    <aside className={`sidebar${open ? " open" : ""}`}>
      <div className="sidebar-brand">🏭 Shift HQ</div>

      <div className="sidebar-user">
        <span className="user-name-s">{user.name}</span>
        <span
          className="role-pill-s"
          style={{ background: ROLE_COLOR[user.role] + "33", color: ROLE_COLOR[user.role] }}
        >
          {user.role}
        </span>
      </div>

      {user.role === "owner" && (
        <div className="sidebar-section">
          <div className="sidebar-label">Factory</div>
          {FACTORIES.map(f => (
            <button
              key={f.id}
              className={`sidebar-btn ${activeFactory === f.id ? "active" : ""}`}
              onClick={() => setActiveFactory(f.id)}
            >
              {f.name}
            </button>
          ))}
          <button
            className={`sidebar-btn ${activeFactory === "all" ? "active" : ""}`}
            onClick={() => setActiveFactory("all")}
          >
            All Factories
          </button>
        </div>
      )}

      <div className="sidebar-section">
        <div className="sidebar-label">Views</div>
        {views.map(v => (
          <button
            key={v}
            className={`sidebar-btn ${activeView === v ? "active" : ""}`}
            onClick={() => setActiveView(v)}
          >
            {{ machines: "⚙️ Machines", charts: "📊 Charts", alerts: "🚨 Alerts", handover: "📋 Handover" }[v]}
          </button>
        ))}
      </div>

      <button className="logout-btn" onClick={onLogout}>Sign out</button>
    </aside>
  );
}
