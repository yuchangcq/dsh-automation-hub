// A wall time is an epoch-shaped number whose UTC fields hold the rule's local clock.
const DAY = 86400000
const WEEK = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']
const ascending = (a, b) => a - b
const pad = n => String(n).padStart(2, '0')

function check(ok) {
  if (!ok) throw new RangeError('Unsupported schedule projection')
}

// Split viewer days at rule-zone transitions and midnights. Each resulting slice
// has a constant offset; a forward jump leaves a gap, a backward jump keeps
// only the earlier copy. Shared across tasks, including every-minute rules.
function slices(dates, timeZone) {
  check(timeZone)
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' })
  function offset(t) {
    const text = fmt.formatToParts(t).find(p => p.type === 'timeZoneName').value
    if (text === 'GMT') return 0
    const [, sign, h, m, s = 0] = /^GMT([+-])(\d+):(\d+)(?::(\d+))?$/.exec(text)
    return (sign === '-' ? -1000 : 1000) * (h * 3600 + m * 60 + Number(s))
  }
  const result = []
  let prev = -Infinity, shift = offset(dates[0].from)
  for (const { key, from, to } of dates) {
    function emit(a, b) {
      let lo = Math.max(prev, a + shift)
      prev = Math.max(prev, b + shift)
      while (lo < prev) {
        const day = Math.floor(lo / DAY) * DAY
        const hi = Math.min(day + DAY, prev)
        result.push({ key, day, lo, hi, shift })
        lo = hi
      }
    }
    const next = offset(to)
    if (shift === next) emit(from, to)
    else {
      let a = from, b = to
      while (b - a > 1) {
        const mid = Math.floor((a + b) / 2)
        if (offset(mid) === shift) a = mid
        else b = mid
      }
      emit(from, b)
      shift = next
      emit(b, to)
    }
  }
  return result
}

function field(text, min, max) {
  const values = new Set()
  for (const part of text.split(',')) {
    const [, a, b, step = '1'] = /^(\*|\d+)(?:-(\d+))?(?:\/(\d+))?$/.exec(part)
    const lo = a === '*' ? min : +a, hi = a === '*' ? max : +(b ?? a)
    check(lo >= min && lo <= hi && hi <= max && +step > 0 && Number.isSafeInteger(+step))
    check(a === '*' ? !b : b || !part.includes('/'))
    for (let i = lo; i <= hi; i += +step) values.add(i)
  }
  return [...values].sort(ascending)
}

function clocks(hours, minutes, second = 0) {
  return hours.flatMap(h => minutes.map(m => ((h * 60 + m) * 60 + second) * 1000))
}

function cron(expression, zone) {
  check(expression.length <= 1024)
  const parts = expression.split(/\s+/)
  check(parts.length === 5)
  const [mins, hours, dates, months, weekdays] = parts.map((s, i) =>
    field(s, [0, 0, 1, 1, 0][i], [59, 23, 31, 12, 7][i]))
  // Vixie cron tests a leading star, not whether a field matches every day.
  const both = parts[2].startsWith('*') || parts[4].startsWith('*')
  const week = weekdays.map(day => day % 7)
  return { zone, times: clocks(hours, mins), matches(date) {
    const dom = dates.includes(date.getUTCDate())
    const dow = week.includes(date.getUTCDay())
    return months.includes(date.getUTCMonth() + 1) && (both ? dom && dow : dom || dow)
  } }
}

function basic(text) {
  const [, y, m, d, h, min, s] = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)$/.exec(text)
  const time = Date.parse(`${y}-${m}-${d}T${h}:${min}:${s}Z`)
  check(new Date(time).toISOString().slice(0, 19).replace(/[-:]/g, '') === text)
  return time
}

function recurrence(text) {
  check(text.length <= 2048)
  const [, tz, stamp, z, fields] = /^DTSTART(?:;TZID=([^:;]+))?:(\d{8}T\d{6})(Z?)\r?\nRRULE:(.+)$/.exec(text)
  check(Boolean(z) !== Boolean(tz))
  const p = Object.create(null)
  for (const part of fields.split(';')) {
    const [, key, value] = /^(FREQ|INTERVAL|COUNT|UNTIL|WKST|BYDAY|BYHOUR|BYMINUTE|BYSECOND|BYMONTHDAY|BYSETPOS)=(.+)$/.exec(part)
    check(!p[key])
    p[key] = value
  }
  const start = basic(stamp), anchor = new Date(start)
  const n = Number(p.INTERVAL ?? 1), count = Number(p.COUNT ?? Infinity)
  check(Number.isSafeInteger(n) && n > 0 && !(p.COUNT && p.UNTIL))
  check(!p.COUNT || (Number.isInteger(count) && count > 0 && count <= 1000))
  const until = p.UNTIL ? basic(/^(.*)Z$/.exec(p.UNTIL)[1]) : Infinity
  const rule = { zone: tz || 'UTC', start, until, count }
  if (p.FREQ === 'MINUTELY' || p.FREQ === 'HOURLY') {
    const step = n * (p.FREQ === 'MINUTELY' ? 60000 : 3600000)
    check(Number.isSafeInteger(step) && !Object.keys(p).some(k => k.startsWith('BY')))
    return { ...rule, step }
  }
  check(['DAILY', 'WEEKLY', 'MONTHLY'].includes(p.FREQ))
  const numbers = (s, fallback, max) => {
    if (!s) return [fallback]
    check(/^\d+(,\d+)*$/.test(s))
    return field(s, 0, max)
  }
  const hours = numbers(p.BYHOUR, anchor.getUTCHours(), 23)
  const minutes = numbers(p.BYMINUTE, anchor.getUTCMinutes(), 59)
  const seconds = numbers(p.BYSECOND, anchor.getUTCSeconds(), 59)
  const times = clocks(hours, minutes, seconds[0])
  check(seconds.length === 1)
  const firstDay = Math.floor(start / DAY)
  const weekStart = WEEK.indexOf(p.WKST ?? 'MO')
  const week = day => Math.floor((day + 4 - weekStart) / 7)
  const weekdays = p.BYDAY?.split(',') ?? (p.FREQ === 'WEEKLY' ? [WEEK[anchor.getUTCDay()]] : WEEK)
  check(weekStart >= 0 && weekdays.every(name => WEEK.includes(name)))
  if (p.FREQ === 'MONTHLY') {
    // Native guided editor: day n, falling back to the last day of shorter months.
    const [, day, clamp] = /^(-1|[1-9]|[12]\d|3[01])(,-1)?$/.exec(p.BYMONTHDAY ?? anchor.getUTCDate())
    check(!p.BYDAY && (clamp ? p.BYSETPOS === '1' && times.length === 1 : !p.BYSETPOS))
    return { ...rule, times, matches(date) {
      const delta = (date.getUTCFullYear() - anchor.getUTCFullYear()) * 12 + date.getUTCMonth() - anchor.getUTCMonth()
      const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate()
      return delta % n === 0 && date.getUTCDate() === (+day === -1 ? last : clamp ? Math.min(last, +day) : +day)
    } }
  }
  check(!p.BYMONTHDAY && !p.BYSETPOS)
  return { ...rule, times, matches(date) {
    const day = date.getTime() / DAY
    const delta = p.FREQ === 'WEEKLY' ? week(day) - week(firstDay) : day - firstDay
    return delta % n === 0 && weekdays.includes(WEEK[date.getUTCDay()])
  } }
}

function projection(task, start) {
  const zone = task.timeZone
  if (task.kind === 'every') {
    const step = task.everySeconds * 1000
    check(Number.isSafeInteger(task.everySeconds) && Number.isSafeInteger(step) && step >= 60000)
    return { zone: 'UTC', start, step }
  }
  if (task.kind === 'cron') return cron(task.expression, zone)
  if (task.kind === 'rrule') return recurrence(task.rrule)
  check(task.kind === 'daily' || task.kind === 'weekly')
  const time = Date.parse(`1970-01-01T${task.time}Z`)
  check(time >= 0 && time < DAY)
  const week = task.kind === 'weekly' ? task.weekdays : null
  if (task.kind === 'weekly') check(Array.isArray(week) && week.length && week.every(w => Number.isInteger(w) && w >= 1 && w <= 7))
  return { zone, times: [time], matches: date => !week || week.includes(date.getUTCDay() || 7) }
}

function lowerBound(times, t) {
  let lo = 0, hi = times.length
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (times[mid] < t) lo = mid + 1
    else hi = mid
  }
  return lo
}

function expand(rule, windows, due, add) {
  const { start = -Infinity, until = Infinity, times, step } = rule
  let remaining = rule.count ?? Infinity
  for (const { key, day, lo, hi, shift } of windows) {
    const a = Math.max(lo, start), b = Math.min(hi, until + shift + 1)
    if (a >= b || (!step && !rule.matches(new Date(day)))) continue
    // Count slots in [a,b) by index; never walk the minute-by-minute sequence.
    const index = t => step ? Math.ceil((t - start) / step) : lowerBound(times, t - day)
    const left = index(a), right = Math.min(index(b), left + remaining)
    remaining -= right - left
    // COUNT is measured from DTSTART, including accepted or coalesced occurrences.
    const first = index(Math.max(a, due + shift + 1))
    if (key && first < right) {
      add(key, (step ? start + step * first : day + times[first]) - shift, right - first)
    }
    if (!remaining) break
  }
}

/** Forecast an active catalog into a 1-based viewer-local month, without replaying a backlog. */
export function monthPlan(tasks, year, month) {
  const days = {}, limited = [], cache = new Map()
  const local = (d, m = month) => {
    const date = new Date(0)
    date.setHours(0, 0, 0, 0)
    return date.setFullYear(year, m - 1, d)
  }
  const start = local(1), end = local(1, month + 1)
  const prefix = `${String(year).padStart(4, '0')}-${pad(month)}`
  const dates = []
  for (let d = 1; d <= 31 && local(d) < end; d++) {
    dates.push({ key: `${prefix}-${pad(d)}`, from: local(d), to: local(d + 1) })
  }
  function windows(rule) {
    // Include a guard day for folds crossing midnight. Counted rules need a
    // bounded history; older COUNT anchors fall back to the committed instant.
    const history = rule.count < Infinity && rule.start < start + DAY
    check(!history || start - rule.start <= 366 * DAY)
    const key = `${rule.zone}:${history}`
    if (!cache.has(key)) {
      const past = []
      for (let d = history ? -368 : 0; d <= 0; d++) past.push({ from: local(d), to: local(d + 1) })
      cache.set(key, slices([...past, ...dates], rule.zone))
    }
    return cache.get(key)
  }
  for (const task of tasks) {
    if (task.status !== 'active') continue
    const { id, kind } = task
    const anchor = Date.parse(task.scheduledAt)
    const due = Math.max(anchor, Date.parse(task.deliveryFloorEndsAt ?? task.scheduledAt))
    if (!Number.isFinite(due) || due >= end) continue
    const rows = new Map()
    function add(key, first, count) {
      const row = rows.get(key)
      if (row) row.count += count
      else rows.set(key, { id, first, count })
    }
    const committed = dates.find(d => due >= d.from && due < d.to)
    if (committed) add(committed.key, due, 1)
    if (kind !== 'at' && kind !== 'after') {
      try {
        const rule = projection(task, anchor)
        if (rule.count !== 1) expand(rule, windows(rule), due, add)
      } catch {
        limited.push(id)
        rows.clear()
        if (committed) add(committed.key, due, 1)
      }
    }
    for (const [key, row] of rows) (days[key] ??= []).push(row)
  }
  for (const rows of Object.values(days)) rows.sort((a, b) => a.first - b.first)
  return { days, limited }
}
