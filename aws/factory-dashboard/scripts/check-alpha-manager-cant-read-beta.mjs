/**
 * Test: Alpha manager (priya@alpha.com) cannot read Factory Beta's machines or workers.
 *
 * Run after `aws amplifygen3 local run` and `bash scripts/create-demo-users.sh`:
 *
 *   AMPLIFY_BACKEND_URL=<local.endpoint from amplify.local.json> \
 *   AMPLIFY_BACKEND_PUBLISHABLE_KEY=hpk_v1.local \
 *   DEMO_PASSWORD="YourDemoPassword1!" \
 *   node scripts/check-alpha-manager-cant-read-beta.mjs
 */

import { createClientFromEnv } from '@aws-amplifygen3/backend-client-js'

const password = process.env.DEMO_PASSWORD
if (!password) {
  console.error('Set DEMO_PASSWORD before running this script.')
  process.exit(1)
}

const b = createClientFromEnv()   // reads AMPLIFY_BACKEND_URL + AMPLIFY_BACKEND_PUBLISHABLE_KEY

// 1. Sign in as Alpha manager
const { error: signInErr } = await b.auth.signIn.email({
  email: 'priya@alpha.com',
  password,
})
if (signInErr) {
  console.error('Sign-in failed:', signInErr.message)
  process.exit(1)
}
console.log('Signed in as priya@alpha.com (Alpha manager)')

// 2. Fetch all machines the API returns
const { data: machines, error: machErr } = await b.from('machines').select('id, factory_id, name')
if (machErr) {
  console.error('Machines query failed:', machErr.message)
  process.exit(1)
}

const betaMachines = (machines ?? []).filter(m => m.factory_id === 'f2')

// 3. Fetch all workers the API returns
const { data: workers, error: wrkErr } = await b.from('workers').select('id, factory_id, name')
if (wrkErr) {
  console.error('Workers query failed:', wrkErr.message)
  process.exit(1)
}

const betaWorkers = (workers ?? []).filter(w => w.factory_id === 'f2')

// 4. Report
const passed = betaMachines.length === 0 && betaWorkers.length === 0

console.log({
  alphaMachinesVisible:  (machines ?? []).filter(m => m.factory_id === 'f1').length,
  betaMachinesLeaked:    betaMachines.length,
  alphaWorkersVisible:   (workers ?? []).filter(w => w.factory_id === 'f1').length,
  betaWorkersLeaked:     betaWorkers.length,
})

if (passed) {
  console.log('PASS — Alpha manager sees no Beta data via the API.')
  process.exitCode = 0
} else {
  console.error('FAIL — Beta data is leaking:')
  if (betaMachines.length) console.error('  Beta machines:', betaMachines)
  if (betaWorkers.length)  console.error('  Beta workers:', betaWorkers)
  process.exitCode = 1
}

await b.auth.signOut()
