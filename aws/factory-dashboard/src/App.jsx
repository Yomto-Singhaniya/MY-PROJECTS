import { useState, useEffect } from "react";
import "./App.css";

const MACHINES = [
  { id: "M-01", name: "CNC Lathe",        location: "Bay A" },
  { id: "M-02", name: "Welding Robot",    location: "Bay B" },
  { id: "M-03", name: "Hydraulic Press",  location: "Bay C" },
  { id: "M-04", name: "Conveyor Belt",    location: "Bay D" },
  { id: "M-05", name: "Paint Sprayer",    location: "Bay E" },
];

// Seed values so each machine has a distinct "normal" baseline
const BASELINES = {
  "M-01": { temp: 72,  load: 68 },
  "M-02": { temp: 110, load: 82 },
  "M-03": { temp: 58,  load: 91 },
  "M-04": { temp: 45,  load: 55 },
  "M-05": { temp: 88,  load: 73 },
};

function jitter(value, range = 5) {
  return Math.round(value + (Math.random() - 0.5) * range * 2);
}

function statusFor(temp, load) {
  if (temp > 120 || load > 95) return "critical";
  if (temp > 95  || load > 80) return "warning";
  return "ok";
}

function statusLabel(s) {
  return { ok: "● Online", warning: "▲ Warning", critical: "✕ Critical" }[s];
}

function generateReadings() {
  return MACHINES.map((m) => {
    const base = BASELINES[m.id];
    const temp = jitter(base.temp, 8);
    const load = Math.min(100, Math.max(0, jitter(base.load, 6)));
    return { ...m, temp, load, status: statusFor(temp, load) };
  });
}

function formatTime(d) {
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export default function App() {
  const [machines, setMachines] = useState(generateReadings);
  const [lastUpdated, setLastUpdated] = useState(new Date());

  useEffect(() => {
    const id = setInterval(() => {
      setMachines(generateReadings());
      setLastUpdated(new Date());
    }, 2000);
    return () => clearInterval(id);
  }, []);

  const counts = machines.reduce(
    (acc, m) => { acc[m.status]++; return acc; },
    { ok: 0, warning: 0, critical: 0 }
  );

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-left">
          <span className="factory-icon">🏭</span>
          <div>
            <h1>Factory Floor Dashboard</h1>
            <p className="subtitle">Live machine telemetry — updates every 2 s</p>
          </div>
        </div>
        <div className="summary-badges">
          <span className="badge badge-ok">{counts.ok} Online</span>
          <span className="badge badge-warning">{counts.warning} Warning</span>
          <span className="badge badge-critical">{counts.critical} Critical</span>
        </div>
      </header>

      <main className="grid">
        {machines.map((m) => (
          <div key={m.id} className={`card card-${m.status}`}>
            <div className="card-top">
              <div>
                <span className="machine-id">{m.id}</span>
                <h2 className="machine-name">{m.name}</h2>
                <span className="machine-location">{m.location}</span>
              </div>
              <span className={`status-pill pill-${m.status}`}>
                {statusLabel(m.status)}
              </span>
            </div>

            <div className="metrics">
              <div className="metric">
                <span className="metric-label">🌡 Temperature</span>
                <span className="metric-value">{m.temp} °C</span>
                <div className="bar-track">
                  <div
                    className={`bar-fill bar-temp bar-${m.status}`}
                    style={{ width: `${Math.min(100, (m.temp / 150) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="metric">
                <span className="metric-label">⚡ Load</span>
                <span className="metric-value">{m.load}%</span>
                <div className="bar-track">
                  <div
                    className={`bar-fill bar-load bar-${m.status}`}
                    style={{ width: `${m.load}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        ))}
      </main>

      <footer className="app-footer">
        Last updated: {formatTime(lastUpdated)}
      </footer>
    </div>
  );
}
