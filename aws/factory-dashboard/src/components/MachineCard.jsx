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

export default function MachineCard({ machine, reading, onSimulateOverheat }) {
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
        </div>
        <span className={`spill spill-${s}`}>
          {s === "ok" ? "â— Online" : s === "warning" ? "â–² Warning" : "âœ• Critical"}
        </span>
      </div>

      <div className="mcard-metrics">
        <div className="mmetric">
          <span className="mm-label">ðŸŒ¡ Temp</span>
          <span className="mm-val">{temp} Â°C</span>
          <Bar value={temp} max={150} status={s} />
        </div>
        <div className="mmetric">
          <span className="mm-label">âš¡ Load</span>
          <span className="mm-val">{load}%</span>
          <Bar value={load} status={s} />
        </div>
        <div className="mmetric">
          <span className="mm-label">ðŸ“¦ Output</span>
          <span className="mm-val">{output} u/h</span>
          <Bar value={output} max={300} status={s} />
        </div>
      </div>

      {onSimulateOverheat && (
        <button className="overheat-btn" onClick={() => onSimulateOverheat(machine)}>
          ðŸ”¥ Simulate Overheat
        </button>
      )}
    </div>
  );
}
