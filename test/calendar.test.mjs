import test from 'node:test'
import assert from 'node:assert/strict'
import { monthPlan } from '../src/calendar.js'

const originalTZ = process.env.TZ
process.env.TZ = 'UTC'
test.after(() => {
  if (originalTZ === undefined) delete process.env.TZ
  else process.env.TZ = originalTZ
})

const entry = (kind, scheduledAt, fields = {}) => Object.freeze({
  id: kind, status: 'active', kind, scheduledAt, ...fields,
})
const rr = (scheduledAt, stamp, rule, id = 'r') => entry('rrule', scheduledAt, {
  id, rrule: `DTSTART${stamp}\nRRULE:${rule}`,
})
const row = (id, at, count = 1) => ({ id, first: Date.parse(at), count })

test('only active tasks, committed delivery floor, local month bounds and sort', () => {
  const source = Object.freeze([
    entry('at', '2026-02-01T08:00Z'),
    entry('after', '2026-01-31T23:59Z', { deliveryFloorEndsAt: '2026-02-01T00:01Z' }),
    entry('at', '2026-03-01T00:00Z'),
    ...['paused', 'ended'].map(status => entry('daily', '2026-02-01T00:00Z', { status })),
  ])
  assert.deepEqual(monthPlan(source, 2026, 2), { limited: [], days: {
    '2026-02-01': [row('after', '2026-02-01T00:01Z'), row('at', '2026-02-01T08:00Z')],
  } })
})

test('every keeps the original grid and coalesces due slots through the floor', () => {
  const t = entry('every', '2026-01-31T23:57:15Z', { everySeconds: 120, deliveryFloorEndsAt: '2026-02-01T00:02:00Z' })
  const { days } = monthPlan([t], 2026, 2)
  assert.equal(Object.keys(days).length, 28)
  assert.deepEqual(days['2026-02-01'], [row('every', '2026-02-01T00:02Z', 720)])
  assert.deepEqual(days['2026-02-28'], [row('every', '2026-02-28T00:01:15Z', 720)])
})

test('daily milliseconds and ISO Sunday map across rule-zone and viewer date boundaries', () => {
  const { days, limited } = monthPlan([
    entry('daily', '2024-02-28T18:16:02.375Z', { timeZone: 'Asia/Kathmandu', time: '00:01:02.375' }),
    entry('weekly', '2024-02-03T16:00Z', { timeZone: 'Asia/Shanghai', weekdays: [7], time: '00:00:00.000' }),
  ], 2024, 2)
  assert.deepEqual(limited, [])
  assert.deepEqual(days['2024-02-29'], [row('daily', '2024-02-29T18:16:02.375Z')])
  assert.deepEqual(days['2024-02-24'], [row('weekly', '2024-02-24T16:00Z')])
  assert.equal(Object.keys(days).length, 6)
})

test('native workday preset honors the anchor, zone and UTC UNTIL inclusive', () => {
  const t = rr('2026-01-02T01:00Z', ';TZID=Asia/Shanghai:20251201T090000',
    'FREQ=WEEKLY;INTERVAL=1;BYDAY=MO,TU,WE,TH,FR;UNTIL=20260105T010000Z')
  assert.deepEqual(monthPlan([t], 2026, 1), { limited: [], days: {
    '2026-01-02': [row('r', '2026-01-02T01:00Z')], '2026-01-05': [row('r', '2026-01-05T01:00Z')],
  } })
})

test('DAILY sorts clocks and counts from DTSTART rather than scheduledAt', () => {
  const t = rr('2026-01-01T09:30Z', ':20251231T130000Z',
    'FREQ=DAILY;BYHOUR=13,9;BYMINUTE=0,30;COUNT=7')
  assert.deepEqual(monthPlan([t], 2026, 1), { limited: [], days: {
    '2026-01-01': [row('r', '2026-01-01T09:30Z', 3)], '2026-01-02': [row('r', '2026-01-02T09:00Z')],
  } })
})

test('guided once and end-of-month clamping differ from a plain 31st', () => {
  const source = ['FREQ=DAILY;COUNT=1', 'FREQ=MONTHLY;INTERVAL=1;BYMONTHDAY=31,-1;BYSETPOS=1',
    'FREQ=MONTHLY'].map((rule, i) => rr('2024-01-31T04:00Z', ':20240131T040000Z', rule, String(i)))
  assert.deepEqual(monthPlan(source, 2024, 2), {
    limited: [], days: { '2024-02-29': [row('1', '2024-02-29T04:00Z')] },
  })
})

test('five-field Cron: star-sensitive Vixie day matching, ranges, steps, and Sunday 7', () => {
  const source = ['*/15 8-9 1 * 1,7', '0 1 */2 * 1'].map((expression, i) =>
    entry('cron', '2025-12-01T08:00Z', { expression, timeZone: 'UTC', id: String(i) }))
  const { days, limited } = monthPlan(source, 2026, 1)
  assert.deepEqual(limited, [])
  assert.deepEqual(days['2026-01-01'], [row('0', '2026-01-01T08:00Z', 8)])
  assert.deepEqual(days['2026-01-04'], [row('0', '2026-01-04T08:00Z', 8)])
  assert.deepEqual(days['2026-01-05'], [row('1', '2026-01-05T01:00Z'), row('0', '2026-01-05T08:00Z', 8)])
  assert.equal(days['2026-01-12'].length, 1)
})

test('spring gap skips the local occurrence; autumn fold selects the earlier instant', () => {
  const timeZone = 'America/New_York'
  const gap = entry('daily', '2026-03-07T07:30Z', { timeZone, time: '02:30:00.000' })
  const spring = monthPlan([gap], 2026, 3)
  assert.equal(spring.days['2026-03-08'], undefined)
  assert.deepEqual(spring.days['2026-03-09'], [row('daily', '2026-03-09T06:30Z')])
  const fold = entry('cron', '2026-10-31T05:30Z', { timeZone, expression: '30 1 * * *' })
  const autumn = monthPlan([fold], 2026, 11)
  assert.deepEqual(autumn.days['2026-11-01'], [row('cron', '2026-11-01T05:30Z')])
  assert.deepEqual(autumn.days['2026-11-02'], [row('cron', '2026-11-02T06:30Z')])
})

test('viewer-local 23/25-hour days distinguish elapsed time from wall intervals', () => {
  process.env.TZ = 'America/New_York'
  try {
    const source = [entry('every', '2000-01-01T05:00Z', { everySeconds: 60 }),
      rr('2000-01-01T05:00Z', ';TZID=America/New_York:20000101T000000', 'FREQ=MINUTELY;INTERVAL=1')]
    const counts = (m, key) => monthPlan(source, 2026, m).days[key].map(r => r.count)
    assert.deepEqual(counts(3, '2026-03-08'), [1380, 1380])
    assert.deepEqual(counts(11, '2026-11-01'), [1500, 1440])
  } finally { process.env.TZ = 'UTC' }
})

test('unsupported rules and invalid zones keep only the host occurrence', () => {
  const at = '2026-01-10T12:00Z'
  const source = [rr(at, ':20260110T120000Z', 'FREQ=MONTHLY;BYDAY=2SA'),
    entry('daily', at, { time: '12:00:00', timeZone: 'Bad/Zone' }),
    entry('cron', at, { expression: '*/0 * * * *', timeZone: 'UTC' }),
    entry('every', at, { everySeconds: 0 })]
  const limited = source.map(t => t.id)
  assert.deepEqual(monthPlan(source, 2026, 1), { limited, days: { '2026-01-10': limited.map(id => row(id, at)) } })
  assert.deepEqual(monthPlan(source, 2026, 2), { limited, days: {} })
})

test('every other week across the year boundary respects WKST and DTSTART', () => {
  const t = rr('2025-12-27T08:00Z', ':20251227T080000Z', 'FREQ=WEEKLY;INTERVAL=2;BYDAY=SA,SU;WKST=SU')
  assert.deepEqual(Object.keys(monthPlan([t], 2026, 1).days), ['2026-01-04', '2026-01-10', '2026-01-18', '2026-01-24'])
})

test('half-hour DST fold omits only the repeated wall-clock minutes', () => {
  const t = entry('cron', '2025-01-01T00:00Z', { timeZone: 'Australia/Lord_Howe', expression: '* * * * *' })
  const { days } = monthPlan([t], 2026, 4)
  assert.deepEqual(days['2026-04-04'], [row('cron', '2026-04-04T00:00Z', 1410)])
  assert.deepEqual(days['2026-04-05'], [row('cron', '2026-04-05T00:00Z', 1440)])
})

test('HOURLY includes the committed time once and respects UNTIL; unbounded history is refused', () => {
  const at = '2026-01-01T01:15Z'
  const t = rr(at, ':20251231T231500Z', 'FREQ=HOURLY;INTERVAL=2;UNTIL=20260101T051500Z')
  const old = rr(at, ':20200101T011500Z', 'FREQ=MONTHLY;COUNT=1000', 'old')
  assert.deepEqual(monthPlan([t, old], 2026, 1), {
    limited: ['old'], days: { '2026-01-01': [row('r', at, 3), row('old', at)] },
  })
})
