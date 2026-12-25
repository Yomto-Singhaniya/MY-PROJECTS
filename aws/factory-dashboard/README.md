# Factory Shift Dashboard

A role-scoped factory operations dashboard for shift managers, floor workers, and corporate owners. Live at:

**https://factory-dashboard.amplify.app** (production)

---

## Problem

Factory shift teams have no single view that shows machine health, worker attendance, and open alerts together — and when multiple factories share one tool, workers can accidentally see data from a factory they don't belong to.

## Target user

- **Floor worker** — needs to see their factory's machine status and acknowledge alerts during their shift.
- **Shift manager** — needs the same view plus the ability to trigger simulated overheat events and hand over notes.
- **Corporate owner** — needs a cross-factory view across Factory Alpha and Factory Beta.

---

## Features

- **Machine cards** — temperature, load %, and output (u/h) with colour-coded status (Online / Warning / Critical) and an animated pulse border on critical machines.
- **Live sensor simulation** — readings update every 2 seconds with random jitter around per-machine baselines.
- **Overheat simulation** — managers and owners can fire a simulated overheat alert on any machine; it appears instantly in the Alerts view.
- **Alerts** — workers and managers can mark alerts as checked; the topbar shows an unread count badge on mobile.
- **Charts** — 7-hour trend lines (temperature, load, output) per factory, rendered with Recharts.
- **Handover notes** — a per-factory shift summary showing current machine statuses and open alerts.
- **Role-based access control** — enforced at the database layer with Postgres RLS policies; workers and managers read only their own factory's machines and workers; owners read all.
- **Real authentication** — email-and-password sign-in via Amplify Auth (no mock bypass).
- **Mobile layout** — fixed full-height sidebar overlay, dark backdrop, page scroll lock, safe-area padding on Sign out.

## Latest features
- One-click demo logins (made-up accounts only)
- Role-based access enforced in the database
- Managers request adding or removing machines; the owner approves or rejects
- Removed machines are archived, keeping their history
- Overheat alerts and shift handover

---

## Workflow

```mermaid
flowchart TD
    Login["Sign in with a demo account or email and password"]
    Profile["Load the signed-in user's role and factory"]
    Login --> Profile

    Profile --> Worker["Worker"]
    Profile --> Manager["Manager"]
    Profile --> Owner["Owner"]

    Worker --> Dashboard["Dashboard"]
    Manager --> Dashboard
    Owner --> Dashboard

    Worker --> WorkerViews["View machines and charts for the worker's factory"]
    Worker --> WorkerAlerts["View alerts"]
    WorkerViews --> Handover
    WorkerAlerts --> CheckAlert["Mark an active alert checked"]
    CheckAlert --> Handover

    Manager --> ManagerViews["View machines and charts for the manager's factory"]
    Manager --> ManagerRequests["Open Requests"]
    ManagerViews --> ManagerOverheat{"Simulate overheat"}
    ManagerOverheat -->|"Manager selects a machine"| CreateAlert["Create an alert for that machine"]
    CreateAlert --> AlertsView["Open Alerts"]
    AlertsView --> ManagerCheck["Mark active alerts checked"]
    ManagerCheck --> Handover
    ManagerRequests --> MachineRequest["Submit an add or remove machine request"]

    Owner --> OwnerViews["Select a factory or All Factories"]
    OwnerViews --> Handover
    OwnerViews --> OwnerOverheat{"Simulate overheat"}
    OwnerOverheat -->|"Owner selects a machine"| CreateAlert
    Owner --> OwnerRequests["Open Requests"]
    OwnerRequests --> ReviewRequests["Review pending machine requests"]

    MachineRequest --> Pending["Request status: pending"]
    Pending --> ReviewRequests
    ReviewRequests --> Decision{"Owner decision"}
    Decision -->|"Approve add"| AddMachine["Create the requested machine"]
    Decision -->|"Approve remove"| ArchiveMachine["Set archived_at on the selected machine"]
    Decision -->|"Reject"| Rejected["Request status: rejected"]
    AddMachine --> RequestsDone["Request status: approved"]
    ArchiveMachine --> RequestsDone
    Rejected --> Handover
    RequestsDone --> Handover
    Handover["Open Handover for an auto-generated shift summary"]
```

---

## Demo logins

Password for all accounts: set `window.__DEMO_PASSWORD__ = 'DemoPass1!'` in the browser console, then click any account on the Demo accounts tab. Or use the Sign in manually tab with the same password.

| Name | Email | Role | Factory |
|---|---|---|---|
| Raj Sharma | raj@alpha.com | worker | Factory Alpha |
| Priya Nair | priya@alpha.com | manager | Factory Alpha |
| Tom Okafor | tom@beta.com | worker | Factory Beta |
| Linda Cruz | linda@beta.com | manager | Factory Beta |
| Sam Patel | owner@corp.com | owner | All factories |

> Priya (Alpha manager) cannot read Factory Beta's machines or workers — verified by an automated access test on every deploy.

---

## Architecture

```mermaid
flowchart TD
    Browser["Browser\n(React 19 + Vite)"]

    subgraph Amplify["AWS Amplify Gen 3 (Basic plan)"]
        Hosting["Static hosting\n(CloudFront + S3)"]
        Gateway["Backend gateway\n(PostgREST-compatible Data API)"]
        Auth["Amplify Auth\n(email + password)"]
        DB["Managed Postgres\n(RLS enabled)"]
    end

    Browser -->|"HTTPS"| Hosting
    Browser -->|"apikey header\n(publishable key)"| Gateway
    Browser -->|"sign in / sign out"| Auth
    Gateway -->|"row-level security\nper auth.uid()"| DB
    Auth -->|"JWT"| Gateway

    subgraph DB_Tables["Tables (public schema)"]
        factories
        profiles
        machines
        workers
    end

    DB --> DB_Tables

    subgraph RLS["RLS policies"]
        P1["factories: authenticated read all"]
        P2["profiles: read own row only"]
        P3["machines: owner reads all\nworker/manager reads own factory"]
        P4["workers: same as machines"]
    end

    DB_Tables --> RLS
```

**Data flow for a signed-in worker:**

1. Browser sends the publishable key as `apikey` on every request.
2. The sign-in call returns a JWT stored in the session.
3. Every Data API query runs under that JWT; `auth.uid()` resolves to the user's ID.
4. `my_factory_id()` and `my_role()` are `SECURITY DEFINER` functions that read the `profiles` table; RLS policies call them to filter rows.
5. A user with no `profiles` row (a new sign-up) sees empty results on every table.

Sensor readings (temperature, load, output) are **not stored in the database**. They are generated client-side every 2 seconds in `src/data/seed.js` using fixed baselines and random jitter. The database holds factory, machine, worker, and profile metadata only.

---

## How Amplify Gen 3 and the aws-amplify skill were used

The project uses `aws amplifygen3` (part of the AWS CLI) for every cloud operation:

| Task | Command |
|---|---|
| Local full-stack dev (backend + frontend) | `aws amplifygen3 local run` |
| Create a migration | `aws amplifygen3 local migration create --description "..."` |
| Apply pending migrations | `aws amplifygen3 local migration apply` |
| Create a demo user | `aws amplifygen3 local backend user create --email ... --email-verified` |
| Seed data | `aws amplifygen3 local backend seed` |
| Deploy to preview | `aws amplifygen3 deploy` |
| Deploy to production | `aws amplifygen3 deploy -e production` |
| Seed users on a deployed env | `aws amplifygen3 backend user create --email ... --email-verified --env preview` |
| Seed data on a deployed env | `aws amplifygen3 backend seed --env preview` |

The **aws-amplify Kiro skill** was used to:

- Decide the correct CLI commands for cloud vs. local operations (they differ).
- Apply the RLS pattern: every table's migration includes `enable row level security`, `grant`, and `create policy` in one file so no table is ever accessible without a policy.
- Inject `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` into the Vite bundle at build time via `vite.config.js` — the build service sets these environment variables automatically on each deployment.
- Keep `.secrets/` and `amplify.local.json` out of Git (both are gitignored; the skill's rules forbid committing them).

The browser client is `@aws-amplifygen3/backend-client-js`, initialised in `src/lib/backend.js` with the two build-time variables.

---

## Setup (local development)

**Prerequisites:** Node.js 22+, Docker, AWS CLI v2 (latest).

```bash
# 1. Install dependencies
npm install

# 2. Start the local backend + dev server
aws amplifygen3 local run
# This applies migrations, starts Postgres + the Data API on :3001,
# and the Vite dev server on :5174.

# 3. Seed demo users (in a second terminal, while local run is up)
DEMO_PASSWORD="DemoPass1!" bash scripts/create-demo-users.sh
# Creates all five accounts and runs seed.sql.

# 4. Open http://localhost:5174
# In the browser console: window.__DEMO_PASSWORD__ = 'DemoPass1!'
# Then click any account on the Demo accounts tab.
```

**Run the access test** (confirms Alpha manager cannot read Beta data):

```bash
AMPLIFY_BACKEND_URL=http://localhost:3001 \
AMPLIFY_BACKEND_PUBLISHABLE_KEY=hpk_v1.local \
DEMO_PASSWORD="DemoPass1!" \
node scripts/check-alpha-manager-cant-read-beta.mjs
```

---

## Running cost

The app is deployed on the **Amplify Gen 3 Basic plan**, which is free. It uses:

- Amplify static hosting (CloudFront-backed)
- Amplify managed Postgres (included on Basic)
- Amplify Auth (email + password, included on Basic)

No custom domain, no WAF custom rules, no additional AWS services. There are no charges as long as usage stays within Basic plan limits.

---

## Limitations

- **Sensor data is simulated.** Temperature, load, and output readings are generated in the browser from fixed baselines in `src/data/seed.js`. No real sensors or IoT pipeline exists; the database stores only factory/machine/worker metadata.
- **No real-time push.** The dashboard polls a client-side interval every 2 seconds; it does not use WebSockets or database subscriptions.
- **No write operations from the client.** Workers cannot update shift status, attendance, or machine state through the UI. The only write path is via admin CLI commands or `seed.sql`.
- **No sign-up flow.** New user accounts must be created by an admin with `aws amplifygen3 backend user create`. A new sign-up with no `profiles` row sees empty data on every view.
- **Demo password delivery.** The demo login tab requires manually setting `window.__DEMO_PASSWORD__` in the browser console. There is no in-app password entry on that tab; use the Sign in manually tab instead.
