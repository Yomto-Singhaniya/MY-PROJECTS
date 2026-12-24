import { useState, useEffect, useCallback } from "react";
import { FACTORIES, MACHINES, liveReadings } from "./data/seed.js";
import Login    from "./components/Login.jsx";
import Sidebar  from "./components/Sidebar.jsx";
import MachineCard  from "./components/MachineCard.jsx";
import Charts       from "./components/Charts.jsx";
import AlertBanner  from "./components/AlertBanner.jsx";
import Handover     from "./components/Handover.jsx";
import "./App.css";

let alertSeq = 1;

export default function App() {
  const [user,          setUser]          = useState(null);
  const [activeFactory, setActiveFactory] = useState(null);
  const [activeView,    setActiveView]    = useState("machines");
  const [readings,      setReadings]      = useState(liveReadings);
  const [alerts,        setAlerts]        = useState([]);
  const [sidebarOpen,   setSidebarOpen]   = useState(false);

  // Set default factory when user logs in
  const handleLogin = useCallback((u) => {
    setUser(u);
    setActiveFactory(u.factory_id ?? "f1");
    setActiveView("machines");
    setAlerts([]);
  }, []);

  // Refresh readings every 2 s
  useEffect(() => {
    const id = setInterval(() => setReadings(liveReadings()), 2000);
    return () => clearInterval(id);
  }, []);

  if (!user) return <Login onLogin={handleLogin} />;

  // Visible factories
  const visibleFactories = user.role === "owner" && activeFactory === "all"
    ? FACTORIES
    : FACTORIES.filter(f => f.id === (user.factory_id ?? activeFactory));

  const displayFactory = activeFactory === "all" ? "f1" : activeFactory;
  const visibleMachines = MACHINES.filter(m =>
    user.role === "owner"
      ? (activeFactory === "all" || m.factory_id === activeFactory)
      : m.factory_id === user.factory_id
  );

  // Filter alerts to visible factory
  const visibleAlerts = user.role === "owner"
    ? alerts
    : alerts.filter(a => a.factory_id === user.factory_id);

  function simulateOverheat(machine) {
    const alert = {
      id:         alertSeq++,
      factory_id: machine.factory_id,
      machine:    machine.name,
      message:    `⚠️ Overheat detected on ${machine.name} — temperature exceeded 130 °C`,
      time:       new Date().toLocaleTimeString(),
      checked:    false,
      checkedBy:  null,
    };
    setAlerts(prev => [alert, ...prev]);
    setActiveView("alerts");
  }

  function markChecked(alertId) {
    setAlerts(prev =>
      prev.map(a => a.id === alertId ? { ...a, checked: true, checkedBy: user.name } : a)
    );
  }

  const canCheck = user.role === "worker" || user.role === "manager";
  const canSimulate = user.role === "manager" || user.role === "owner";

  return (
    <div className="layout">
      {/* Mobile top bar */}
      <div className="topbar">
        <button className="hamburger" onClick={() => setSidebarOpen(o => !o)}>☰</button>
        <span className="topbar-title">🏭 Shift HQ</span>
        {visibleAlerts.filter(a => !a.checked).length > 0 && (
          <span className="alert-dot">{visibleAlerts.filter(a => !a.checked).length}</span>
        )}
      </div>

      <Sidebar
        user={user}
        activeFactory={activeFactory}
        setActiveFactory={setActiveFactory}
        activeView={activeView}
        setActiveView={(v) => { setActiveView(v); setSidebarOpen(false); }}
        onLogout={() => setUser(null)}
        open={sidebarOpen}
      />

      {sidebarOpen && <div className="overlay" onClick={() => setSidebarOpen(false)} />}

      <main className="main-content">
        <div className="page-header">
          <h1 className="page-title">
            {{ machines: "⚙️ Machines", charts: "📊 Charts", alerts: "🚨 Alerts", handover: "📋 Handover" }[activeView]}
          </h1>
          <span className="factory-label">
            {activeFactory === "all" ? "All Factories" : FACTORIES.find(f => f.id === displayFactory)?.name}
          </span>
        </div>

        {activeView === "machines" && (
          activeFactory === "all"
            ? FACTORIES.map(f => (
                <div key={f.id} className="factory-group">
                  <h2 className="factory-group-heading">{f.name} — {f.location}</h2>
                  <div className="machines-grid">
                    {visibleMachines.filter(m => m.factory_id === f.id).map(m => (
                      <MachineCard
                        key={m.id}
                        machine={m}
                        reading={readings[m.id]}
                        onSimulateOverheat={canSimulate ? simulateOverheat : null}
                      />
                    ))}
                  </div>
                </div>
              ))
            : (
                <div className="machines-grid">
                  {visibleMachines.map(m => (
                    <MachineCard
                      key={m.id}
                      machine={m}
                      reading={readings[m.id]}
                      onSimulateOverheat={canSimulate ? simulateOverheat : null}
                    />
                  ))}
                </div>
              )
        )}

        {activeView === "charts" && (
          <Charts factoryId={activeFactory === "all" ? "all" : displayFactory} />
        )}

        {activeView === "alerts" && (
          <AlertBanner
            alerts={visibleAlerts}
            onCheck={markChecked}
            canCheck={canCheck}
          />
        )}

        {activeView === "handover" && (
          <Handover
            user={user}
            factoryId={user.factory_id ?? displayFactory}
            readings={readings}
            alerts={visibleAlerts}
            machines={visibleMachines}
          />
        )}
      </main>
    </div>
  );
}
