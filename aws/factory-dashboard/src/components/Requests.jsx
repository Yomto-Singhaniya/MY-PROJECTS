import { useState, useEffect, useCallback } from "react";
import { backend } from "../lib/backend.js";

const STATUS_LABEL = { pending: "⏳ Pending", approved: "✅ Approved", rejected: "❌ Rejected" };
const TYPE_LABEL   = { add: "Add machine", remove: "Remove machine" };

export default function Requests({ user, machines, onRequestSettled }) {
  const [requests,  setRequests]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState(null);

  // Form state (manager only)
  const [formOpen,    setFormOpen]    = useState(false);
  const [reqType,     setReqType]     = useState("remove");
  const [machineId,   setMachineId]   = useState("");
  const [machineName, setMachineName] = useState("");
  const [machineBay,  setMachineBay]  = useState("");
  const [reason,      setReason]      = useState("");
  const [submitting,  setSubmitting]  = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error: err } = await backend()
      .from("machine_requests")
      .select("id, machine_id, factory_id, request_type, reason, status, requested_by, reviewed_by, created_at, reviewed_at")
      .order("created_at", { ascending: false });
    if (err) setError(err.message);
    else setRequests(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const payload = {
      factory_id:   user.factory_id,
      request_type: reqType,
      reason,
      ...(reqType === "remove" && machineId   ? { machine_id: machineId } : {}),
      ...(reqType === "add"    && machineName ? { machine_name: machineName, machine_bay: machineBay || null } : {}),
    };
    const { error: err } = await backend().from("machine_requests").insert(payload);
    setSubmitting(false);
    if (err) { setError(err.message); return; }
    setFormOpen(false);
    setReason("");
    setMachineId("");
    setMachineName("");
    setMachineBay("");
    load();
  }

  async function handleReview(id, status) {
    setError(null);
    const { error: err } = await backend()
      .from("machine_requests")
      .update({ status, reviewed_by: user.id, reviewed_at: new Date().toISOString() })
      .eq("id", id);
    if (err) { setError(err.message); return; }
    await load();
    if (onRequestSettled) onRequestSettled(); // tell App to refresh machines
  }

  const isManager = user.role === "manager";
  const isOwner   = user.role === "owner";

  // Active (non-archived) machines this manager can request removal for
  const activeMachines = machines.filter(m => !m.archived_at);

  // Which machines already have a pending removal request
  const pendingMachineIds = new Set(
    requests.filter(r => r.request_type === "remove" && r.status === "pending" && r.machine_id)
            .map(r => r.machine_id)
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

      {isManager && (
        <div>
          <button className="check-btn" onClick={() => setFormOpen(o => !o)} style={{ marginBottom: 8 }}>
            {formOpen ? "Cancel" : "+ New request"}
          </button>

          {formOpen && (
            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 10, maxWidth: 480, background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, padding: 16 }}>
              <div style={{ display: "flex", gap: 8 }}>
                {["remove", "add"].map(t => (
                  <button key={t} type="button"
                    className={`login-tab${reqType === t ? " active" : ""}`}
                    onClick={() => setReqType(t)}>
                    {TYPE_LABEL[t]}
                  </button>
                ))}
              </div>

              {reqType === "remove" && (
                <select
                  required
                  value={machineId}
                  onChange={e => setMachineId(e.target.value)}
                  style={{ background: "var(--surf2)", border: "1px solid var(--border)", borderRadius: 8, padding: "8px 10px", color: "var(--text)", fontSize: "0.9rem" }}
                >
                  <option value="">Select machine…</option>
                  {activeMachines.map(m => (
                    <option key={m.id} value={m.id} disabled={pendingMachineIds.has(m.id)}>
                      {m.name}{pendingMachineIds.has(m.id) ? " (removal pending)" : ""}
                    </option>
                  ))}
                </select>
              )}

              {reqType === "add" && (<>
                <input
                  required
                  type="text"
                  placeholder="Machine name (e.g. CNC Lathe C1)"
                  value={machineName}
                  onChange={e => setMachineName(e.target.value)}
                  style={{ background: "var(--surf2)", border: "1px solid var(--border)", borderRadius: 8, padding: "8px 10px", color: "var(--text)", fontSize: "0.9rem" }}
                />
                <input
                  type="text"
                  placeholder="Bay (optional, e.g. Bay 6)"
                  value={machineBay}
                  onChange={e => setMachineBay(e.target.value)}
                  style={{ background: "var(--surf2)", border: "1px solid var(--border)", borderRadius: 8, padding: "8px 10px", color: "var(--text)", fontSize: "0.9rem" }}
                />
              </>)}

              <textarea
                required
                placeholder="Reason for request…"
                value={reason}
                onChange={e => setReason(e.target.value)}
                rows={3}
                style={{ background: "var(--surf2)", border: "1px solid var(--border)", borderRadius: 8, padding: "8px 10px", color: "var(--text)", fontSize: "0.9rem", resize: "vertical" }}
              />
              <button type="submit" className="check-btn" disabled={submitting}>
                {submitting ? "Submitting…" : "Submit request"}
              </button>
            </form>
          )}
        </div>
      )}

      {error && <p className="login-error">{error}</p>}
      {loading && <p className="login-note">Loading…</p>}

      {!loading && requests.length === 0 && (
        <div className="no-alerts">No machine requests yet.</div>
      )}

      {requests.map(r => {
        const machine = machines.find(m => m.id === r.machine_id);
        const isPending = r.status === "pending";
        return (
          <div key={r.id} className={`alert-row${isPending ? " alert-active" : ""}`} style={{ flexDirection: "column", alignItems: "flex-start", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", width: "100%", flexWrap: "wrap", gap: 8 }}>
              <span style={{ fontWeight: 700, fontSize: "0.9rem" }}>
                {TYPE_LABEL[r.request_type]}{machine ? `: ${machine.name}` : ""}
              </span>
              <span className={`spill spill-${r.status === "approved" ? "ok" : r.status === "rejected" ? "critical" : "warning"}`}>
                {STATUS_LABEL[r.status]}
              </span>
            </div>
            <p style={{ fontSize: "0.85rem", color: "var(--muted)", margin: 0 }}>{r.reason}</p>
            <p style={{ fontSize: "0.75rem", color: "var(--muted)", margin: 0 }}>
              {new Date(r.created_at).toLocaleString()}
              {r.reviewed_at ? ` · Reviewed ${new Date(r.reviewed_at).toLocaleString()}` : ""}
            </p>

            {isOwner && isPending && (
              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                <button className="check-btn" onClick={() => handleReview(r.id, "approved")}>Approve</button>
                <button className="overheat-btn" style={{ padding: "5px 12px", fontSize: "0.8rem" }} onClick={() => handleReview(r.id, "rejected")}>Reject</button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
