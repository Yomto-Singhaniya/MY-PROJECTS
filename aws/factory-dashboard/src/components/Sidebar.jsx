const ROLE_COLOR = { worker: "#3b82f6", manager: "#f59e0b", owner: "#a855f7" };

export default function Sidebar({ user, factories = [], activeFactory, setActiveFactory, activeView, setActiveView, onLogout, open }) {
  const views = user.role === "worker"
    ? ["machines", "charts", "alerts", "handover"]
    : ["machines", "charts", "alerts", "handover", "requests"];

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
          {factories.map(f => (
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
            {{ machines: "⚙️ Machines", charts: "📊 Charts", alerts: "🚨 Alerts", handover: "📋 Handover", requests: "🔧 Requests" }[v]}
          </button>
        ))}
      </div>

      <button className="logout-btn" onClick={onLogout}>Sign out</button>
    </aside>
  );
}
