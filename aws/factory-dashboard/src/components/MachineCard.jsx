function Bar({ value, max = 100, status }) {
  return (
    <div className="bar-track">
      <div
        className={`bar-fill bar-${status}`}
        style={{ width: `${Math.min(100, (value / max) * 100)}%` }}
      />
    </div>
  );
}

function statusOf(temp, load) {
  if (temp > 120 || load > 95) return "critical";
  if (temp > 95  || load > 80) return "warning";
  return "ok";
}

export default function MachineCard({ machine, reading, removalPending, onSimulateOverheat }) {
  if (!reading) return null;
  const { temp, load, output } = reading;
  const s = statusOf(temp, load);

  return (
    <div className={`mcard mcard-${s}`}>
      <div className="mcard-top">
        <div>
          <span className="mcard-id">{machine.id.toUpperCase()}</span>
          <div className="mcard-name">{machine.name}</div>
          <div className="mcard-bay">{machine.bay}</div>
          {removalPending && (
            <div style={{ marginTop: 4, fontSize: "0.72rem", fontWeight: 600, color: "var(--warn)", background: "var(--warn-dim)", borderRadius: 999, padding: "2px 8px", display: "inline-block" }}>
              Removal pending
            </div>
          )}
        </div>
        <span className={`spill spill-${s}`}>
          {s === "ok" ? "● Online" : s === "warning" ? "▲ Warning" : "✕ Critical"}
        </span>
      </div>

      <div className="mcard-metrics">
        <div className="mmetric">
          <span className="mm-label">🌡 Temp</span>
          <span className="mm-val">{temp} °C</span>
          <Bar value={temp} max={150} status={s} />
        </div>
        <div className="mmetric">
          <span className="mm-label">⚡ Load</span>
          <span className="mm-val">{load}%</span>
          <Bar value={load} status={s} />
        </div>
        <div className="mmetric">
          <span className="mm-label">📦 Output</span>
          <span className="mm-val">{output} u/h</span>
          <Bar value={output} max={300} status={s} />
        </div>
      </div>

      {onSimulateOverheat && (
        <button className="overheat-btn" onClick={() => onSimulateOverheat(machine)}>
          🔥 Simulate Overheat
        </button>
      )}
    </div>
  );
}
