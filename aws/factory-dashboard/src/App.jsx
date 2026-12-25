import { useState, useEffect, useCallback, useRef } from "react";
import { backend } from "./lib/backend.js";
import { FACTORIES, MACHINES, liveReadings } from "./data/seed.js"; // static fallback for charts/readings
import Login       from "./components/Login.jsx";
import Sidebar     from "./components/Sidebar.jsx";
import MachineCard from "./components/MachineCard.jsx";
import Charts      from "./components/Charts.jsx";
import AlertBanner from "./components/AlertBanner.jsx";
import Handover    from "./components/Handover.jsx";
import Requests    from "./components/Requests.jsx";
import "./App.css";

let alertSeq = 1; // kept only as a local fallback key; DB id is used when available

export default function App() {
  const [user,          setUser]          = useState(null);
  const [activeFactory, setActiveFactory] = useState(null);
  const [activeView,    setActiveView]    = useState("machines");
  const [readings,      setReadings]      = useState(liveReadings);
  const [alerts,        setAlerts]        = useState([]);
  const [sidebarOpen,   setSidebarOpen]   = useState(false);
  const userRef = useRef(null); // kept in sync for poll callbacks

  // factories / machines come from the DB; seed.js values used as static fallback
  // for the live-readings simulator (which doesn't touch the DB).
  const [dbFactories, setDbFactories] = useState(FACTORIES);
  const [dbMachines,  setDbMachines]  = useState([]);
  const [pendingRemovalIds, setPendingRemovalIds] = useState(new Set());

  const loadMachines = useCallback(async () => {
    const b = backend();
    const [{ data: factories }, { data: machines }, { data: requests }] = await Promise.all([
      b.from("factories").select("id, name, location").order("id"),
      b.from("machines").select("id, factory_id, name, bay, archived_at").order("id"),
      b.from("machine_requests").select("machine_id, status").eq("status", "pending"),
    ]);
    if (factories) setDbFactories(factories);
    if (machines) {
      setDbMachines(machines);
      setReadings(liveReadings(machines.map(m => m.id)));
    }
    if (requests)  setPendingRemovalIds(new Set((requests ?? []).map(r => r.machine_id).filter(Boolean)));
  }, []);

  const loadAlerts = useCallback(async () => {
    const { data } = await backend()
      .from("alerts")
      .select("id, factory_id, machine_id, machine_name, message, checked, checked_by_name, created_at")
      .order("created_at", { ascending: false });
    if (data) setAlerts(data.map(a => ({
      id:         a.id,
      factory_id: a.factory_id,
      machine:    a.machine_name,
      message:    a.message,
      time:       new Date(a.created_at).toLocaleTimeString(),
      checked:    a.checked,
      checkedBy:  a.checked_by_name ?? null,
    })));
  }, []);

  const handleLogin = useCallback(async (profile) => {
    setUser(profile);
    userRef.current = profile;
    setActiveFactory(profile.factory_id ?? "f1");
    setActiveView("machines");
    setAlerts([]);
    await Promise.all([loadMachines(), loadAlerts()]);
  }, [loadMachines, loadAlerts]);

  // Refresh simulated sensor readings every 2 s
  useEffect(() => {
    const id = setInterval(() => setReadings(liveReadings(dbMachines.map(m => m.id))), 2000);
    return () => clearInterval(id);
  }, [dbMachines]);

  // Poll DB alerts and machines every 10 s so other users' screens stay in sync
  useEffect(() => {
    const id = setInterval(() => {
      if (!userRef.current) return;
      loadAlerts();
      loadMachines();
    }, 10000);
    return () => clearInterval(id);
  }, [loadAlerts, loadMachines]);

  // Lock page scroll while mobile sidebar is open
  useEffect(() => {
    document.body.classList.toggle("menu-open", sidebarOpen);
    return () => document.body.classList.remove("menu-open");
  }, [sidebarOpen]);

  async function handleLogout() {
    await backend().auth.signOut().catch(() => {});
    userRef.current = null;
    setUser(null);
    setDbMachines([]);
    setAlerts([]);
  }

  if (!user) return <Login onLogin={handleLogin} />;

  // ── derived view state ──────────────────────────────────────────────────────
  const displayFactory = activeFactory === "all" ? (dbFactories[0]?.id ?? "f1") : activeFactory;

  // Active machines: RLS already hides archived ones for workers/managers;
  // owners see all but we exclude archived from active-view totals.
  const visibleMachines = dbMachines.filter(m => {
    const inScope = user.role === "owner"
      ? (activeFactory === "all" || m.factory_id === activeFactory)
      : m.factory_id === user.factory_id;
    return inScope && !m.archived_at;
  });

  const visibleAlerts = user.role === "owner"
    ? alerts
    : alerts.filter(a => a.factory_id === user.factory_id);

  // ── actions ─────────────────────────────────────────────────────────────────
  async function simulateOverheat(machine) {
    const { data, error } = await backend().from("alerts").insert({
      factory_id:   machine.factory_id,
      machine_id:   machine.id,
      machine_name: machine.name,
      message:      `⚠️ Overheat detected on ${machine.name} — temperature exceeded 130 °C`,
    }).select("id, factory_id, machine_name, message, checked, checked_by_name, created_at").single();
    if (!error && data) {
      setAlerts(prev => [{
        id:         data.id,
        factory_id: data.factory_id,
        machine:    data.machine_name,
        message:    data.message,
        time:       new Date(data.created_at).toLocaleTimeString(),
        checked:    false,
        checkedBy:  null,
      }, ...prev]);
    }
    setActiveView("alerts");
  }

  async function markChecked(alertId) {
    await backend().from("alerts")
      .update({ checked: true, checked_by_id: user.id, checked_by_name: user.name })
      .eq("id", alertId);
    setAlerts(prev =>
      prev.map(a => a.id === alertId ? { ...a, checked: true, checkedBy: user.name } : a)
    );
  }

  const canCheck    = user.role === "worker" || user.role === "manager";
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
        factories={dbFactories}
        activeFactory={activeFactory}
        setActiveFactory={setActiveFactory}
        activeView={activeView}
        setActiveView={(v) => { setActiveView(v); setSidebarOpen(false); }}
        onLogout={handleLogout}
        open={sidebarOpen}
      />

      <div className={`overlay${sidebarOpen ? " open" : ""}`} onClick={() => setSidebarOpen(false)} style={sidebarOpen ? { touchAction: "none" } : undefined} />

      <main className="main-content">
        <div className="page-header">
          <h1 className="page-title">
            {{ machines: "⚙️ Machines", charts: "📊 Charts", alerts: "🚨 Alerts", handover: "📋 Handover", requests: "🔧 Requests" }[activeView]}
          </h1>
          <span className="factory-label">
            {activeFactory === "all"
              ? "All Factories"
              : dbFactories.find(f => f.id === displayFactory)?.name}
          </span>
        </div>

        {activeView === "machines" && (
          activeFactory === "all"
            ? dbFactories.map(f => (
                <div key={f.id} className="factory-group">
                  <h2 className="factory-group-heading">{f.name} — {f.location}</h2>
                  <div className="machines-grid">
                    {visibleMachines.filter(m => m.factory_id === f.id).map(m => (
                      <MachineCard
                        key={m.id}
                        machine={m}
                        reading={readings[m.id]}
                        removalPending={pendingRemovalIds.has(m.id)}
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
                      removalPending={pendingRemovalIds.has(m.id)}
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

        {activeView === "requests" && (
          <Requests
            user={user}
            machines={dbMachines.filter(m => user.role === "owner" || m.factory_id === user.factory_id)}
            onRequestSettled={loadMachines}
          />
        )}
      </main>
    </div>
  );
}
