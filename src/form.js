// Browser-only draft values are deliberately separate from the Host wire format.
export const frequencies = ["at", "daily", "weekly", "every", "cron", "rrule"];
export const units = { days: 86400, hours: 3600, minutes: 60, seconds: 1 };

function localDateTime(date) {
  if (!Number.isFinite(date.getTime())) return "";
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return compactInstant(shifted.toISOString().slice(0, -1));
}

// datetime-local may abbreviate zero seconds and trailing fractional zeros.
function compactInstant(value) {
  return value.replace(/\.([0-9]{1,3})$/, (_, ms) => Number(ms) ? "." + ms.replace(/0+$/, "") : "")
    .replace(/T(\d\d:\d\d):00$/, "T$1");
}

export function createDraft(task, now = Date.now()) {
  const seconds = task?.everySeconds ?? 3600;
  const unit = Object.keys(units).find(key => seconds % units[key] === 0);
  // A stored delay already has a committed instant. Never restart its countdown.
  const once = task?.kind === "after" || task?.kind === "at";
  const nextHour = new Date(Math.ceil((now + 3600000) / 60000) * 60000);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const start = localDateTime(nextHour).slice(0, 10).replaceAll("-", "") + "T090000";
  const dtstart = zone === "UTC" ? `DTSTART:${start}Z` : `DTSTART;TZID=${zone}:${start}`;
  const create = task?.target.kind === "session" ? undefined : task?.target.create;
  return {
    title: task?.title ?? "", prompt: task?.prompt ?? "",
    kind: once ? "at" : task?.kind ?? "daily",
    at: localDateTime(once ? new Date(task.scheduledAt) : nextHour),
    time: task?.time?.replace(/\.000$/, "").replace(/^(\d\d:\d\d):00$/, "$1") ?? "09:00",
    timeZone: task?.timeZone ?? zone, localZone: zone,
    weekdays: task?.weekdays?.slice() ?? [1, 2, 3, 4, 5],
    interval: String(seconds / units[unit]), unit,
    expression: task?.expression ?? "0 9 * * 1-5",
    rrule: task?.rrule ?? `${dtstart}\nRRULE:FREQ=WEEKLY;BYDAY=MO`,
    // workspaceId identifies a Workspace for a new destination. cwd is only the
    // directory of an ungrouped destination (or a pre-v3 stored target kept for display).
    target: task?.target.kind ?? "new_once", workspaceId: create?.workspaceId ?? "", cwd: create?.cwd ?? "",
  };
}

function timingOf(draft) {
  const { kind } = draft;
  const time_zone = draft.timeZone.trim();
  const time = draft.time.length === 5 ? draft.time + ":00" : draft.time;
  switch (kind) {
    case "at": return { kind, at: compactInstant(draft.at) };
    case "daily": return { kind, daily: { time, time_zone } };
    case "weekly": return { kind, weekly: { time, time_zone, weekdays: [...draft.weekdays].sort() } };
    case "every": return { kind, every_seconds: Number(draft.interval) * units[draft.unit] };
    case "cron": return { kind, cron: { expression: draft.expression.trim().replace(/\s+/g, " "), time_zone } };
    case "rrule": return { kind, rrule: draft.rrule.trim().replaceAll("\r\n", "\n") };
    default: return { kind };
  }
}

function validZone(zone) {
  if (zone !== "UTC" && !zone.includes("/")) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch { return false; }
}

const cronBounds = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]];
function validCron(expression) {
  const fields = expression.split(" ");
  return fields.length === 5 && fields.every((field, i) => {
    const [min, max] = cronBounds[i];
    return field.split(",").every(atom => {
      const match = /^(?:\*|(\d+)(?:-(\d+))?)(?:\/(\d+))?$/.exec(atom);
      if (!match) return false;
      const [, start, end, step] = match;
      if (step && (+step < 1 || (start && !end))) return false;
      if (start && (+start < min || +start > max)) return false;
      return !end || (+end >= +start && +end <= max);
    });
  });
}

// Catch common authoring mistakes; the Host owns recurrence evaluation and DST policy.
function validRule(rule) {
  const [start, line, extra] = rule.split("\n");
  const match = /^DTSTART(?:;TZID=([^:;]+))?:(\d{8}T\d{6})(Z?)$/i.exec(start);
  if (extra !== undefined || !match || !line?.toUpperCase().startsWith("RRULE:")) return false;
  if (match[1] ? match[3] || !validZone(match[1]) : !match[3]) return false;
  const date = match[2].replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)$/i, "$1-$2-$3T$4:$5:$6Z");
  if (!Number.isFinite(Date.parse(date)) || new Date(date).toISOString().replace(".000", "") !== date) return false;
  const parts = line.slice(6).toUpperCase().split(";");
  return parts.every(part => /^[A-Z]+=[^=\s]+$/.test(part))
    && parts.some(part => /^FREQ=(MINUTELY|HOURLY|DAILY|WEEKLY|MONTHLY|YEARLY)$/.test(part));
}

function issue(field, code) {
  return { field, error: `edit.${code}` };
}

function validateTiming(timing, draft, now) {
  const { kind } = timing;
  if (!frequencies.includes(kind)) return issue("kind", "invalidKind");
  if (kind === "at") {
    const date = new Date(timing.at);
    // A skipped local clock time or a nonexistent date must not silently roll forward.
    if (!/^\d{4}-\d{2}-\d{2}T/.test(timing.at) || localDateTime(date) !== timing.at || date.getTime() <= now) {
      return issue("at", "invalidAt");
    }
  }
  if (kind === "every" && (!/^\d+$/.test(draft.interval) || !Number.isSafeInteger(timing.every_seconds) || timing.every_seconds < 60)) {
    return issue("interval", "invalidInterval");
  }
  const calendar = timing.daily ?? timing.weekly ?? timing.cron;
  if (calendar && !validZone(calendar.time_zone)) return issue("timeZone", "invalidZone");
  if ((timing.daily || timing.weekly) && !/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?$/.test(calendar.time)) {
    return issue("time", "invalidTime");
  }
  if (timing.weekly) {
    const { weekdays } = timing.weekly;
    if (!weekdays.length || new Set(weekdays).size !== weekdays.length || weekdays.some(n => !Number.isInteger(n) || n < 1 || n > 7)) {
      return issue("weekdays", "invalidWeekdays");
    }
  }
  if (timing.cron && !validCron(timing.cron.expression)) return issue("expression", "invalidCron");
  if (kind === "rrule" && !validRule(timing.rrule)) return issue("rrule", "invalidRule");
}

export function buildRequest(draft, task, now = Date.now()) {
  const title = draft.title.trim();
  const prompt = draft.prompt.trim();
  if (!title || title.length > 120) return issue("title", "invalidTitle");
  if (!prompt) return issue("prompt", "invalidPrompt");
  const patch = {};
  if (title !== task?.title) patch.title = title;
  if (prompt !== task?.prompt) patch.prompt = prompt;
  const timing = timingOf(draft);
  if (!task || JSON.stringify(timing) !== JSON.stringify(timingOf(createDraft(task, now)))) {
    const error = validateTiming(timing, draft, now);
    if (error) return error;
    patch.timing = timing.kind === "at" ? { kind: "at", at: new Date(timing.at).toISOString() } : timing;
  }
  if (task) {
    if (!Object.keys(patch).length) return issue("", "unchanged");
    return { request: { id: task.id, action: "update", patch, expectedUpdatedAt: task.updatedAt ?? null } };
  }
  if (!["new", "new_once"].includes(draft.target)) return issue("target", "invalidTarget");
  const target = { kind: draft.target };
  // DSH 0.4: workspace membership is named by id; cwd only names a directory for a Session that belongs to no Workspace.
  // Never send both: a stale cwd from an old draft must not override or accompany the chosen Workspace.
  if (draft.workspaceId) target.create = { workspaceId: draft.workspaceId };
  else if (draft.cwd) target.create = { cwd: draft.cwd };
  return { request: { ...patch, target } };
}
