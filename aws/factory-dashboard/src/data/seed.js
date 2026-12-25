// All fake demo data. Phase 2 will replace this with DB rows.

export const FACTORIES = [
  { id: "f1", name: "Factory Alpha", location: "Sector 7-G" },
  { id: "f2", name: "Factory Beta",  location: "Sector 12-B" },
];

export const MACHINES = [
  // Factory Alpha
  { id: "m1", factory_id: "f1", name: "CNC Lathe A1",       bay: "Bay 1" },
  { id: "m2", factory_id: "f1", name: "Welding Robot A2",   bay: "Bay 2" },
  { id: "m3", factory_id: "f1", name: "Hydraulic Press A3", bay: "Bay 3" },
  { id: "m4", factory_id: "f1", name: "Conveyor Belt A4",   bay: "Bay 4" },
  { id: "m5", factory_id: "f1", name: "Paint Sprayer A5",   bay: "Bay 5" },
  // Factory Beta
  { id: "m6", factory_id: "f2", name: "CNC Lathe B1",       bay: "Bay 1" },
  { id: "m7", factory_id: "f2", name: "Welding Robot B2",   bay: "Bay 2" },
  { id: "m8", factory_id: "f2", name: "Hydraulic Press B3", bay: "Bay 3" },
  { id: "m9", factory_id: "f2", name: "Conveyor Belt B4",   bay: "Bay 4" },
  { id: "m10",factory_id: "f2", name: "Paint Sprayer B5",   bay: "Bay 5" },
];

// Demo login accounts — Phase 2 turns these into real Cognito users
export const DEMO_USERS = [
  { email: "raj@alpha.com",    name: "Raj Sharma",    role: "worker",  factory_id: "f1" },
  { email: "priya@alpha.com",  name: "Priya Nair",    role: "manager", factory_id: "f1" },
  { email: "tom@beta.com",     name: "Tom Okafor",    role: "worker",  factory_id: "f2" },
  { email: "linda@beta.com",   name: "Linda Cruz",    role: "manager", factory_id: "f2" },
  { email: "owner@corp.com",   name: "Sam Patel",     role: "owner",   factory_id: null },
];

// Workers per factory for attendance
export const WORKERS = [
  { id: "w1", factory_id: "f1", name: "Raj Sharma",   shift: "Morning", present: true  },
  { id: "w2", factory_id: "f1", name: "Meena Das",    shift: "Morning", present: true  },
  { id: "w3", factory_id: "f1", name: "Carlos Vega",  shift: "Evening", present: false },
  { id: "w4", factory_id: "f1", name: "Aisha Bello",  shift: "Evening", present: true  },
  { id: "w5", factory_id: "f1", name: "Jin Park",     shift: "Night",   present: true  },
  { id: "w6", factory_id: "f2", name: "Tom Okafor",   shift: "Morning", present: true  },
  { id: "w7", factory_id: "f2", name: "Sara Müller",  shift: "Morning", present: true  },
  { id: "w8", factory_id: "f2", name: "David Kim",    shift: "Evening", present: false },
  { id: "w9", factory_id: "f2", name: "Fatima Al-H",  shift: "Evening", present: true  },
  { id: "w10",factory_id: "f2", name: "Lucas Martins",shift: "Night",   present: false },
];

// Machine reading baselines (temp °C, load %, output units/hr)
export const BASELINES = {
  m1:  { temp: 72,  load: 68, output: 142 },
  m2:  { temp: 110, load: 82, output: 98  },
  m3:  { temp: 58,  load: 91, output: 76  },
  m4:  { temp: 45,  load: 55, output: 210 },
  m5:  { temp: 88,  load: 73, output: 63  },
  m6:  { temp: 68,  load: 71, output: 155 },
  m7:  { temp: 105, load: 79, output: 101 },
  m8:  { temp: 62,  load: 88, output: 82  },
  m9:  { temp: 48,  load: 60, output: 198 },
  m10: { temp: 91,  load: 76, output: 59  },
};

function jitter(v, r) {
  return Math.round(v + (Math.random() - 0.5) * r * 2);
}

// Default baseline for machines not in BASELINES (e.g. req_* from approved add requests)
const DEFAULT_BASELINE = { temp: 65, load: 60, output: 100 };

export function liveReadings(machineIds = []) {
  // Always generate readings for the known baselines
  const knownEntries = Object.entries(BASELINES).map(([id, b]) => [
    id,
    {
      temp:   jitter(b.temp,   8),
      load:   Math.min(100, Math.max(0, jitter(b.load,  6))),
      output: Math.max(0,       jitter(b.output, 12)),
    },
  ]);
  // Also generate readings for any extra IDs (approved add requests, etc.)
  const extraEntries = machineIds
    .filter(id => !BASELINES[id])
    .map(id => [
      id,
      {
        temp:   jitter(DEFAULT_BASELINE.temp,   8),
        load:   Math.min(100, Math.max(0, jitter(DEFAULT_BASELINE.load,  6))),
        output: Math.max(0, jitter(DEFAULT_BASELINE.output, 12)),
      },
    ]);
  return Object.fromEntries([...knownEntries, ...extraEntries]);
}

// 7-hour trend (one point per hour) for charts
export function trendData(machineId) {
  const b = BASELINES[machineId] ?? DEFAULT_BASELINE;
  return Array.from({ length: 7 }, (_, i) => ({
    hour: `${String(i + 8).padStart(2, "0")}:00`,
    temp:   jitter(b.temp,   10),
    load:   Math.min(100, Math.max(0, jitter(b.load,  8))),
    output: Math.max(0, jitter(b.output, 20)),
  }));
}

// Attendance count per factory
export function attendanceSummary(factoryId) {
  const ws = WORKERS.filter(w => w.factory_id === factoryId);
  return { total: ws.length, present: ws.filter(w => w.present).length };
}
