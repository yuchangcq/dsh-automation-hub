import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createCatalogSource, eligible, errorKey, filterRows, localDayKey, readLabels, scheduleZone, writeLabels } from '../src/model.js'

const moduleUrl = new URL('../src/model.js', import.meta.url).href

test('local calendar keys match monthPlan in UTC+ and UTC- zones', () => {
  const code = 'import {localDayKey} from ' + JSON.stringify(moduleUrl) + '; console.log(localDayKey(new Date(2026, 11, 23)), localDayKey(new Date(2026, 6, 1)))'
  for (const tz of ['Asia/Shanghai', 'America/Los_Angeles', 'UTC']) {
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, TZ: tz }, encoding: 'utf8' })
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stdout.trim(), '2026-12-23 2026-07-01', tz)
  }
})

test('scheduleZone reads native timeZone and RRULE anchors without inventing a zone for one-shot tasks', () => {
  assert.equal(scheduleZone({ timeZone: 'Asia/Shanghai', scheduledAt: '2026-12-23T01:00:00Z' }), 'Asia/Shanghai')
  assert.equal(scheduleZone({ rrule: 'DTSTART;TZID=America/New_York:20261223T090000\nRRULE:FREQ=DAILY' }), 'America/New_York')
  assert.equal(scheduleZone({ rrule: 'DTSTART:20261223T090000Z\nRRULE:FREQ=DAILY' }), 'UTC')
  assert.equal(scheduleZone({ kind: 'at', scheduledAt: '2026-12-23T01:00:00Z' }), null)
})

test('service and validation errors map to localized message keys', () => {
  assert.equal(errorKey('schedule_conflict'), 'error.conflict')
  assert.equal(errorKey('schedule_not_found'), 'error.missing')
  assert.equal(errorKey('not_future'), 'error.notFuture')
  assert.equal(errorKey('invalid_time_zone'), 'error.invalidZone')
  assert.equal(errorKey('schedule_execution_pending'), 'error.pending')
  assert.equal(errorKey('unconfirmed'), 'error.unconfirmed')
  assert.equal(errorKey('anything-new'), 'error.unknown')
})

test('catalog source exposes loading, initial error and retry states', async () => {
  let finish
  const source = createCatalogSource(() => new Promise((resolve, reject) => { finish = { resolve, reject } }))
  const states = []
  const stop = source.subscribe(() => states.push(source.getSnapshot()))
  assert.equal(source.getSnapshot().phase, 'loading')
  const first = source.refresh()
  assert.equal(source.getSnapshot().phase, 'loading')
  assert.equal(source.getSnapshot().refreshing, true)
  finish.reject(Error('unconfirmed'))
  assert.equal(await first, false)
  assert.equal(source.getSnapshot().phase, 'error')
  assert.equal(source.getSnapshot().error, 'unconfirmed')
  assert.equal(source.getSnapshot().tasks.length, 0)
  const second = source.refresh()
  assert.equal(source.getSnapshot().phase, 'loading')
  finish.resolve([{ id: 'task-a' }])
  assert.equal(await second, true)
  assert.equal(source.getSnapshot().phase, 'ready')
  assert.equal(source.getSnapshot().tasks[0].id, 'task-a')
  assert.ok(states.length >= 4)
  stop()
})

test('catalog source retains stale tasks on refresh failure and recovers on retry', async () => {
  let finish
  const source = createCatalogSource(() => new Promise((resolve, reject) => { finish = { resolve, reject } }))
  const first = source.refresh()
  finish.resolve([{ id: 'task-a' }])
  await first
  const refresh = source.refresh()
  assert.equal(source.getSnapshot().refreshing, true)
  assert.equal(source.getSnapshot().phase, 'ready')
  assert.equal(source.getSnapshot().tasks.length, 1)
  finish.reject(Error('schedule_conflict'))
  assert.equal(await refresh, false)
  assert.equal(source.getSnapshot().phase, 'error')
  assert.equal(source.getSnapshot().error, 'schedule_conflict')
  assert.equal(source.getSnapshot().tasks[0].id, 'task-a')
  const retry = source.refresh()
  assert.equal(source.getSnapshot().refreshing, true)
  assert.equal(source.getSnapshot().phase, 'ready')
  assert.equal(source.getSnapshot().error, null)
  finish.resolve([{ id: 'task-b' }])
  assert.equal(await retry, true)
  assert.deepEqual(source.getSnapshot().tasks, [{ id: 'task-b' }])
})

test('labels round-trip and hidden selections can be excluded from filtering', () => {
  const data = new Map()
  const store = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }
  writeLabels(store, ['a', 'b'], { group: '巡检', tags: ['日报', '重要'] })
  writeLabels(store, ['a'], { tags: ['夜间'], add: true })
  const saved = readLabels(store).get('a')
  assert.equal(saved.group, '巡检')
  assert.deepEqual(new Set(saved.tags), new Set(['重要', '日报', '夜间']))
  const rows = [
    { task: { id: 'a', title: '日报', prompt: '巡检订单', status: 'active', target: { kind: 'session', sessionId: 's1' } }, group: '巡检', tags: ['重要'], workspace: '项目', path: '/p' },
    { task: { id: 'b', title: '同步', prompt: '归档', status: 'paused', target: { kind: 'session', sessionId: 's2' } }, group: '', tags: [], workspace: '', path: '' },
  ]
  assert.equal(filterRows(rows, { search: '订单', state: 'all', group: '巡检', tag: '重要', workspace: '/p' }).length, 1)
  assert.equal(filterRows(rows, { search: '', state: 'paused', group: '', tag: '', workspace: '-' })[0].task.id, 'b')
})
test('batch eligibility only offers actions that match task state', () => {
  const active = { status: 'active' }
  const paused = { status: 'paused' }
  const ended = { status: 'ended' }
  const running = { status: 'active', executionActive: true }
  assert.equal(eligible(active, 'pause'), true)
  assert.equal(eligible(active, 'resume'), false)
  assert.equal(eligible(paused, 'pause'), false)
  assert.equal(eligible(paused, 'resume'), true)
  assert.equal(eligible(ended, 'resume'), false)
  assert.equal(eligible(active, 'delete'), true)
  assert.equal(eligible(paused, 'delete'), true)
  assert.equal(eligible(running, 'delete'), false)
  assert.equal(eligible(running, 'pause'), false)
  assert.equal(eligible(paused, 'delete'), true)
})
