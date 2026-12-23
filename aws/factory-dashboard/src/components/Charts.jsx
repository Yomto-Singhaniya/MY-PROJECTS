import {
  LineChart, Line, BarChart, Bar as RBar,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from "recharts";
import { trendData, MACHINES, attendanceSummary } from "../data/seed.js";

function Panel({ title, children }) {
  return (
    <div className="chart-panel">
      <div className="chart-title">{title}</div>
      {children}
    </div>
  );
}

export default function Charts({ factoryId }) {
  // Show first machine of the factory for trend charts
  const machines = MACHINES.filter(m => m.factory_id === factoryId);
  const demo = machines[0];
  const trend = demo ? trendData(demo.id) : [];
  const att   = attendanceSummary(factoryId);

  const attData = [
    { name: "Present", value: att.present },
    { name: "Absent",  value: att.total - att.present },
  ];

  // Per-machine output snapshot
  const outputSnap = machines.map(m => ({
    name: m.name.split(" ").slice(-1)[0], // short label
    output: trendData(m.id).at(-1).output,
  }));

  return (
    <div className="charts-grid">
      <Panel title={`🌡 Temperature trend — ${demo?.name ?? ""}`}>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={trend}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2e3348" />
            <XAxis dataKey="hour" tick={{ fill: "#8892a4", fontSize: 11 }} />
            <YAxis tick={{ fill: "#8892a4", fontSize: 11 }} unit="°C" />
            <Tooltip contentStyle={{ background: "#1a1d27", border: "1px solid #2e3348" }} />
            <Line type="monotone" dataKey="temp" stroke="#ef4444" dot={false} strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      </Panel>

      <Panel title={`⚡ Load trend — ${demo?.name ?? ""}`}>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={trend}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2e3348" />
            <XAxis dataKey="hour" tick={{ fill: "#8892a4", fontSize: 11 }} />
            <YAxis tick={{ fill: "#8892a4", fontSize: 11 }} unit="%" />
            <Tooltip contentStyle={{ background: "#1a1d27", border: "1px solid #2e3348" }} />
            <Line type="monotone" dataKey="load" stroke="#f59e0b" dot={false} strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      </Panel>

      <Panel title="📦 Output snapshot (all machines)">
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={outputSnap}>
            <CartesianGrid strokeDasharray="3 3" stroke="#2e3348" />
            <XAxis dataKey="name" tick={{ fill: "#8892a4", fontSize: 11 }} />
            <YAxis tick={{ fill: "#8892a4", fontSize: 11 }} unit=" u" />
            <Tooltip contentStyle={{ background: "#1a1d27", border: "1px solid #2e3348" }} />
            <RBar dataKey="output" fill="#3b82f6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Panel>

      <Panel title="👷 Attendance">
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={attData} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" stroke="#2e3348" />
            <XAxis type="number" tick={{ fill: "#8892a4", fontSize: 11 }} />
            <YAxis type="category" dataKey="name" tick={{ fill: "#8892a4", fontSize: 12 }} width={60} />
            <Tooltip contentStyle={{ background: "#1a1d27", border: "1px solid #2e3348" }} />
            <RBar dataKey="value" fill="#22c55e" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Panel>
    </div>
  );
}
