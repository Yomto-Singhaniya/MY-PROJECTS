export default function AlertBanner({ alerts, onCheck, canCheck }) {
  if (!alerts.length) {
    return <div className="no-alerts">✅ No active alerts</div>;
  }

  return (
    <div className="alert-list">
      {alerts.map(a => (
        <div key={a.id} className={`alert-row alert-${a.checked ? "done" : "active"}`}>
          <div className="alert-info">
            <span className="alert-icon">{a.checked ? "✅" : "🚨"}</span>
            <div>
              <div className="alert-msg">{a.message}</div>
              <div className="alert-meta">{a.machine} · {a.time}</div>
            </div>
          </div>
          {!a.checked && canCheck && (
            <button className="check-btn" onClick={() => onCheck(a.id)}>
              Mark checked
            </button>
          )}
          {a.checked && <span className="checked-label">Checked by {a.checkedBy}</span>}
        </div>
      ))}
    </div>
  );
}
