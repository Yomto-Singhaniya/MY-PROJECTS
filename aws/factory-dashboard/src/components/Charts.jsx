import {
  LineChart, Line, BarChart, Bar as RBar,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from "recharts";
import { trendData, MACHINES, FACTORIES, attendanceSummary } from "../data/seed.js";

function Panel({ title, children }) {
  return (
    <div className="chart-panel">
      <div className="chart-title">{title}</div>
      {children}
    </div>
  );
}

export default function Charts({ factoryId }) {
  const isAll = factoryId === "all";

  // Machines to cover
  const machines = isAll
    ? MACHINES
    : MACHINES.filter(m => m.factory_id === factoryId);

  // For trend charts use the first machine of each relevant factory
  const trendFactories = isAll ? FACTORIES : FACTORIES.filter(f => f.id === factoryId);
  const demoMachines = trendFactories.map(f => MACHINES.find(m => m.factory_id === f.id)).filter(Boolean);

  // Attendance — sum across all visible factories
  const attAgg = trendFactories.reduce(
    (acc, f) => {
      const s = attendanceSummary(f.id);
      return { total: acc.total + s.total, present: acc.present + s.present };
    },
    { total: 0, present: 0 }
  );

  const attData = [
    { name: "Present", value: attAgg.present },
    { name: "Absent",  value: attAgg.total - attAgg.present },
  ];

  // Per-machine output snapshot — label includes factory prefix when showing all
  const outputSnap = machines.map(m => ({
    name: isAll
      ? `${FACTORIES.find(f => f.id === m.factory_id)?.name.replace("Factory ", "")} – ${m.name.split(" ").slice(-1)[0]}`
      : m.name.split(" ").slice(-1)[0],
    output: trendData(m.id).at(-1).output,
  }));

  return (
    <div className="charts-grid">
      {demoMachines.map(demo => {
        const trend = trendData(demo.id);
        const factoryName = FACTORIES.find(f => f.id === demo.factory_id)?.name ?? "";
        return (
          <Panel key={demo.id} title={`🌡 Temperature trend — ${demo.name}${isAll ? ` (${factoryName})` : ""}`}>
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
        );
      })}

      {demoMachines.map(demo => {
        const trend = trendData(demo.id);
        const factoryName = FACTORIES.find(f => f.id === demo.factory_id)?.name ?? "";
        return (
          <Panel key={demo.id} title={`⚡ Load trend — ${demo.name}${isAll ? ` (${factoryName})` : ""}`}>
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
        );
      })}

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
