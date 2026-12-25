/**
 * Tests for machine approval flow RLS rules.
 *
 * Run after `aws amplifygen3 local run` and `bash scripts/create-demo-users.sh`:
 *
 *   AMPLIFY_BACKEND_URL=http://localhost:3001 \
 *   AMPLIFY_BACKEND_PUBLISHABLE_KEY=hpk_v1.local \
 *   DEMO_PASSWORD="DemoPass1!" \
 *   node scripts/test-machine-requests.mjs
 */

import { createClient } from '@aws-amplifygen3/backend-client-js'

const url      = process.env.AMPLIFY_BACKEND_URL
const key      = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
const password = process.env.DEMO_PASSWORD

if (!url || !key || !password) {
  console.error('Set AMPLIFY_BACKEND_URL, AMPLIFY_BACKEND_PUBLISHABLE_KEY and DEMO_PASSWORD.')
  process.exit(1)
}

let passed = 0
let failed = 0

function assert(label, condition, detail = '') {
  if (condition) {
    console.log(`  PASS  ${label}`)
    passed++
  } else {
    console.error(`  FAIL  ${label}${detail ? ' - ' + detail : ''}`)
    failed++
  }
}

async function signIn(email) {
  const b = createClient(url, key)
  const { error } = await b.auth.signIn.email({ email, password })
  if (error) throw new Error(`Sign-in failed for ${email}: ${error.message}`)
  return b
}

// -- sign in as each persona --------------------------------------------------
console.log('\nSigning in-')
const asAlphaManager = await signIn('priya@alpha.com')   // manager, factory f1
const asBetaManager  = await signIn('linda@beta.com')    // manager, factory f2
const asWorker       = await signIn('raj@alpha.com')     // worker, factory f1
const asOwner        = await signIn('owner@corp.com')    // owner, all factories

// -- 1. Worker cannot insert a request ---------------------------------------
console.log('\n1. Worker cannot insert a machine request')
{
  const { error } = await asWorker.from('machine_requests').insert({
    factory_id: 'f1', request_type: 'remove', machine_id: 'm1', reason: 'worker attempt',
  })
  assert('Worker insert blocked', !!error, error?.code ?? 'no error')
}

// -- 2. Manager cannot insert for another factory -----------------------------
console.log('\n2. Alpha manager cannot request for Beta factory')
{
  const { error } = await asAlphaManager.from('machine_requests').insert({
    factory_id: 'f2', request_type: 'remove', machine_id: 'm6', reason: 'cross-factory attempt',
  })
  assert('Cross-factory insert blocked', !!error, error?.code ?? 'no error')
}

// -- 3. Manager can insert for own factory ------------------------------------
console.log('\n3. Alpha manager can request removal of m1')
let req1Id = null
{
  const { data, error } = await asAlphaManager.from('machine_requests')
    .insert({ factory_id: 'f1', request_type: 'remove', machine_id: 'm1', reason: 'test removal' })
    .select('id')
    .single()
  assert('Manager insert own factory succeeds', !error && !!data?.id, error?.message)
  req1Id = data?.id
}

// -- 4. One pending per machine - second request blocked ----------------------
console.log('\n4. Cannot create a second pending request for the same machine')
{
  const { error } = await asAlphaManager.from('machine_requests').insert({
    factory_id: 'f1', request_type: 'remove', machine_id: 'm1', reason: 'duplicate attempt',
  })
  assert('Duplicate pending blocked', !!error, error?.code ?? 'no error')
}

// -- 5. Beta manager cannot see Alpha's requests ------------------------------
console.log('\n5. Beta manager cannot read Alpha requests')
{
  const { data } = await asBetaManager.from('machine_requests').select('id, factory_id')
  const alphaVisible = (data ?? []).filter(r => r.factory_id === 'f1')
  assert('Beta manager sees no Alpha requests', alphaVisible.length === 0,
    `${alphaVisible.length} Alpha rows visible`)
}

// -- 6. Alpha manager can read own requests -----------------------------------
console.log('\n6. Alpha manager can read own factory requests')
{
  const { data } = await asAlphaManager.from('machine_requests').select('id, factory_id')
  const own = (data ?? []).filter(r => r.factory_id === 'f1')
  assert('Alpha manager sees own requests', own.length > 0, `${own.length} rows`)
}

// -- 7. Manager cannot approve (update status) --------------------------------
console.log('\n7. Manager cannot approve a request')
if (req1Id) {
  const { error, data } = await asAlphaManager.from('machine_requests')
    .update({ status: 'approved', reviewed_by: 'self', reviewed_at: new Date().toISOString() })
    .eq('id', req1Id)
    .select('id, status')
  // RLS blocks via USING clause ? 0 rows updated (not an error, but data is empty)
  const rowsUpdated = (data ?? []).length
  assert('Manager approve blocked (0 rows updated)',
    !error && rowsUpdated === 0,
    error ? error.message : `${rowsUpdated} rows updated`)

  // Double-check: status still 'pending' in DB
  const { data: check } = await asOwner.from('machine_requests').select('status').eq('id', req1Id).single()
  assert('Request status still pending after manager update attempt',
    check?.status === 'pending', `status=${check?.status}`)
}

// -- 8. Owner can approve - trigger archives the machine ----------------------
console.log('\n8. Owner approves removal; machine gets archived_at set')
if (req1Id) {
  // Owner must set reviewed_by and reviewed_at per WITH CHECK
  const { data: ownerProfile } = await asOwner.from('profiles').select('id').limit(1).single()
  const ownerId = ownerProfile?.id

  const { error } = await asOwner.from('machine_requests')
    .update({ status: 'approved', reviewed_by: ownerId, reviewed_at: new Date().toISOString() })
    .eq('id', req1Id)
  assert('Owner approve succeeds', !error, error?.message)

  // Give the trigger a moment then check archived_at on m1
  await new Promise(r => setTimeout(r, 300))
  const { data: machine } = await asOwner.from('machines').select('id, archived_at').eq('id', 'm1').single()
  assert('Machine archived_at is set after approval', !!machine?.archived_at,
    machine ? `archived_at=${machine.archived_at}` : 'machine not found')
}

// -- 9. Archived machine hidden from worker/manager ---------------------------
console.log('\n9. Archived machine hidden from worker and manager')
{
  const { data: wMachines } = await asWorker.from('machines').select('id')
  assert('Worker cannot see archived m1', !(wMachines ?? []).some(m => m.id === 'm1'),
    'archived machine visible to worker')

  const { data: mMachines } = await asAlphaManager.from('machines').select('id')
  assert('Manager cannot see archived m1', !(mMachines ?? []).some(m => m.id === 'm1'),
    'archived machine visible to manager')
}

// -- 10. Owner can still see archived machine ---------------------------------
console.log('\n10. Owner can still see archived machine')
{
  const { data } = await asOwner.from('machines').select('id, archived_at').eq('id', 'm1').maybeSingle()
  assert('Owner sees archived m1', !!data, 'owner cannot see archived machine')
}

// -- 11. Owner can reject a request -------------------------------------------
console.log('\n11. Owner can reject a pending request')
let req2Id = null
{
  // Beta manager creates a request to reject
  const { data } = await asBetaManager.from('machine_requests')
    .insert({ factory_id: 'f2', request_type: 'remove', machine_id: 'm6', reason: 'test reject' })
    .select('id').single()
  req2Id = data?.id

  const { data: ownerProfile } = await asOwner.from('profiles').select('id').limit(1).single()
  const { error } = await asOwner.from('machine_requests')
    .update({ status: 'rejected', reviewed_by: ownerProfile?.id, reviewed_at: new Date().toISOString() })
    .eq('id', req2Id)
  assert('Owner reject succeeds', !error, error?.message)

  // m6 should NOT be archived
  await new Promise(r => setTimeout(r, 300))
  const { data: machine } = await asOwner.from('machines').select('id, archived_at').eq('id', 'm6').single()
  assert('Rejected removal does not archive machine', !machine?.archived_at,
    `archived_at=${machine?.archived_at}`)
}

// -- BUG 1 (new): Approved add request - machine visible in Machines for manager + owner --
console.log('\nBug 1 (new) - Approved add request: machine visible in Machines view')
{
  const { data: addReq, error: addErr } = await asAlphaManager.from('machine_requests').insert({
    factory_id:   'f1',
    request_type: 'add',
    machine_name: 'Visibility Test Mill',
    machine_bay:  'Bay 7',
    reason:       'visibility test',
  }).select('id').single()
  assert('B1-new: Manager submits add request', !addErr && !!addReq?.id, addErr?.message)

  if (addReq?.id) {
    const { data: ownerProfile } = await asOwner.from('profiles').select('id').limit(1).single()
    const { error: approveErr } = await asOwner.from('machine_requests')
      .update({ status: 'approved', reviewed_by: ownerProfile?.id, reviewed_at: new Date().toISOString() })
      .eq('id', addReq.id)
    assert('B1-new: Owner approves add request', !approveErr, approveErr?.message)

    await new Promise(r => setTimeout(r, 300))

    const { data: req } = await asOwner.from('machine_requests').select('machine_id').eq('id', addReq.id).single()
    const newMachineId = req?.machine_id
    assert('B1-new: machine_id populated on request', !!newMachineId)

    const { data: managerMachines } = await asAlphaManager.from('machines').select('id, factory_id, name')
    assert('B1-new: Alpha manager sees new machine in machines',
      (managerMachines ?? []).some(m => m.id === newMachineId),
      `ids: ${(managerMachines ?? []).map(m => m.id).join(',')}`)

    const { data: ownerMachines } = await asOwner.from('machines').select('id')
    assert('B1-new: Owner sees new machine in machines',
      (ownerMachines ?? []).some(m => m.id === newMachineId))

    const { data: betaMachines2 } = await asBetaManager.from('machines').select('id')
    assert('B1-new: Beta manager cannot see Alpha new machine',
      !(betaMachines2 ?? []).some(m => m.id === newMachineId))

    const { data: dupeCheck } = await asOwner.from('machines').select('id').eq('id', newMachineId)
    assert('B1-new: No duplicate inserted', (dupeCheck ?? []).length === 1,
      `${(dupeCheck ?? []).length} rows`)

    try {
      const { execSync } = await import('child_process')
      execSync(`aws amplifygen3 local db query "delete from public.machines where id = '${newMachineId}'"`, { stdio: 'pipe' })
      execSync(`aws amplifygen3 local db query "delete from public.machine_requests where id = ${addReq.id}"`, { stdio: 'pipe' })
    } catch (_) {}
  }
}

// -- BUG 1: Alert saved to DB and visible to same-factory users + owner --------
console.log('\nBug 1 - Alert persistence and cross-user visibility')
{
  // Manager creates an alert (simulated overheat)
  const { data: alertData, error: alertErr } = await asAlphaManager.from('alerts').insert({
    factory_id:   'f1',
    machine_id:   'm2',
    machine_name: 'Welding Robot A2',
    message:      '?? Overheat detected on Welding Robot A2 - temperature exceeded 130 -C',
  }).select('id, factory_id').single()
  assert('Bug1: Manager can insert alert for own factory', !alertErr && !!alertData?.id, alertErr?.message)
  const alertId = alertData?.id

  // Worker in same factory sees it
  const { data: wAlerts } = await asWorker.from('alerts').select('id, factory_id')
  const workerSees = (wAlerts ?? []).some(a => a.id === alertId)
  assert('Bug1: Worker in same factory sees alert', workerSees, `visible alerts: ${(wAlerts ?? []).map(a=>a.id).join(',')}`)

  // Owner sees it
  const { data: oAlerts } = await asOwner.from('alerts').select('id, factory_id')
  const ownerSees = (oAlerts ?? []).some(a => a.id === alertId)
  assert('Bug1: Owner sees all factories\' alerts', ownerSees)

  // Beta manager does NOT see Alpha's alert
  const { data: bAlerts } = await asBetaManager.from('alerts').select('id, factory_id')
  const betaSees = (bAlerts ?? []).some(a => a.id === alertId)
  assert('Bug1: Beta manager cannot see Alpha alert', !betaSees, `beta sees ${(bAlerts ?? []).length} alerts`)

  // Worker in same factory can mark it checked
  if (alertId) {
    const { error: checkErr } = await asWorker.from('alerts')
      .update({ checked: true, checked_by_name: 'Raj Sharma' })
      .eq('id', alertId)
    assert('Bug1: Worker can mark alert checked', !checkErr, checkErr?.message)
    // Clean up: service-role delete
    try {
      const { execSync } = await import('child_process')
      execSync(`aws amplifygen3 local db query "delete from public.alerts where id = ${alertId}"`, { stdio: 'pipe' })
    } catch (_) {}
  }
}

// -- BUG 2: Approved 'add' request inserts machine in DB -----------------------
console.log('\nBug 2 - Approved add request inserts machine atomically')
{
  // Beta manager requests adding a new machine
  const { data: addReq, error: addErr } = await asBetaManager.from('machine_requests').insert({
    factory_id:   'f2',
    request_type: 'add',
    machine_name: 'Test Grinder X9',
    machine_bay:  'Bay 9',
    reason:       'capacity expansion test',
  }).select('id').single()
  assert('Bug2: Manager can insert add request with machine_name', !addErr && !!addReq?.id, addErr?.message)

  if (addReq?.id) {
    const { data: ownerProfile } = await asOwner.from('profiles').select('id').limit(1).single()
    // Owner approves - trigger must insert the machine in same transaction
    const { error: approveErr } = await asOwner.from('machine_requests')
      .update({ status: 'approved', reviewed_by: ownerProfile?.id, reviewed_at: new Date().toISOString() })
      .eq('id', addReq.id)
    assert('Bug2: Owner can approve add request', !approveErr, approveErr?.message)

    await new Promise(r => setTimeout(r, 300))

    // The new machine must exist in f2
    const { data: req } = await asOwner.from('machine_requests').select('machine_id, status').eq('id', addReq.id).single()
    assert('Bug2: machine_id is set on approved add request', !!req?.machine_id, `machine_id=${req?.machine_id}`)

    const { data: newMachine } = await asOwner.from('machines').select('id, factory_id, name').eq('id', req?.machine_id ?? '').maybeSingle()
    assert('Bug2: New machine exists in DB after approval', !!newMachine && newMachine.factory_id === 'f2',
      newMachine ? `factory=${newMachine.factory_id}` : 'not found')

    // Beta manager can now see the new machine (RLS: same factory, not archived)
    const { data: betaMachines } = await asBetaManager.from('machines').select('id')
    const betaSees = (betaMachines ?? []).some(m => m.id === req?.machine_id)
    assert('Bug2: Beta manager sees newly added machine', betaSees)

    // Alpha manager/worker cannot see the new Beta machine
    const { data: alphaMachines } = await asAlphaManager.from('machines').select('id')
    const alphaSees = (alphaMachines ?? []).some(m => m.id === req?.machine_id)
    assert('Bug2: Alpha manager cannot see new Beta machine', !alphaSees)

    // Clean up new machine and request
    if (req?.machine_id) {
      try {
        const { execSync } = await import('child_process')
        execSync(`aws amplifygen3 local db query "delete from public.machines where id = '${req.machine_id}'"`, { stdio: 'pipe' })
        execSync(`aws amplifygen3 local db query "delete from public.machine_requests where id = ${addReq.id}"`, { stdio: 'pipe' })
      } catch (_) {}
    }
  }
}

// -- Restore m1 so local stack stays clean ------------------------------------
// (db query bypasses RLS - restore so other tests/sessions aren't broken)
console.log('\nRestoring m1 archived_at to null via service-role-')
try {
  const { execSync } = await import('child_process')
  execSync(`aws amplifygen3 local db query "update public.machines set archived_at = null where id = 'm1'"`, { stdio: 'pipe' })
  console.log('  m1 restored.')
} catch (e) {
  console.warn('  Could not restore m1 (non-fatal):', e.message)
}

// -- Summary ------------------------------------------------------------------
console.log(`\n${'-'.repeat(50)}`)
console.log(`Results: ${passed} passed, ${failed} failed`)
process.exitCode = failed > 0 ? 1 : 0

await Promise.allSettled([
  asAlphaManager.auth.signOut(),
  asBetaManager.auth.signOut(),
  asWorker.auth.signOut(),
  asOwner.auth.signOut(),
])
