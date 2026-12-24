import { WORKERS, attendanceSummary } from "../data/seed.js";

// Simple rules — no AI
function buildSummary(role, factoryId, readings, alerts, machines) {
  const att = attendanceSummary(factoryId);
  const activeAlerts = alerts.filter(a => !a.checked);
  const critMachines = machines.filter(m => {
    const r = readings[m.id];
    return r && (r.temp > 120 || r.load > 95);
  });
  const warnMachines = machines.filter(m => {
    const r = readings[m.id];
    return r && !critMachines.includes(m) && (r.temp > 95 || r.load > 80);
  });
  const avgOutput = machines.reduce((s, m) => s + (readings[m.id]?.output ?? 0), 0) / machines.length;

  const lines = [];

  // All roles see attendance
  lines.push(`👷 Attendance: ${att.present}/${att.total} workers present.`);

  if (critMachines.length)
    lines.push(`🔴 ${critMachines.length} machine(s) in CRITICAL state: ${critMachines.map(m => m.name).join(", ")}.`);
  else if (warnMachines.length)
    lines.push(`🟡 ${warnMachines.length} machine(s) need attention: ${warnMachines.map(m => m.name).join(", ")}.`);
  else
    lines.push("🟢 All machines running normally.");

  if (activeAlerts.length)
    lines.push(`🚨 ${activeAlerts.length} unresolved alert(s) — incoming shift must review before starting work.`);
  else
    lines.push("✅ No open alerts.");

  lines.push(`📦 Average output this shift: ${Math.round(avgOutput)} u/h.`);

  if (role === "worker") {
    lines.push("📌 Action: sign the handover log and brief your replacement.");
  } else if (role === "manager") {
    const absent = WORKERS.filter(w => w.factory_id === factoryId && !w.present);
    if (absent.length)
      lines.push(`⚠️ Absent workers: ${absent.map(w => w.name).join(", ")} — arrange cover.`);
    lines.push("📌 Action: approve handover, notify maintenance if any critical machines remain.");
  } else if (role === "owner") {
    lines.push("📌 Action: review KPIs across both factories; escalate if either has open criticals.");
  }

  return lines;
}

export default function Handover({ user, factoryId, readings, alerts, machines }) {
  const summary = buildSummary(user.role, factoryId, readings, alerts, machines);

  return (
    <div className="handover">
      <div className="handover-title">📋 Shift Handover Summary</div>
      <div className="handover-role">Role: <strong>{user.role}</strong></div>
      <ul className="handover-list">
        {summary.map((line, i) => <li key={i}>{line}</li>)}
      </ul>
      <p className="handover-note">
        Summary is auto-generated from live readings — no AI services used.
      </p>
    </div>
  );
}
