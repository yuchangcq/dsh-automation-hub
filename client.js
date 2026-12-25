window.__ModuleLoader__.load({id:"dsh-automation-hub",factory(require){const module={exports:{}};const exports=module.exports;
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client.jsx
var client_exports = {};
__export(client_exports, {
  apply: () => apply,
  i18n: () => i18n,
  inject: () => inject
});
module.exports = __toCommonJS(client_exports);
var import_react2 = __toESM(require("react"), 1);

// src/Editor.jsx
var import_react = __toESM(require("react"), 1);

// src/form.js
var frequencies = ["at", "daily", "weekly", "every", "cron", "rrule"];
var units = { days: 86400, hours: 3600, minutes: 60, seconds: 1 };
function localDateTime(date) {
  if (!Number.isFinite(date.getTime())) return "";
  const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 6e4);
  return compactInstant(shifted.toISOString().slice(0, -1));
}
function compactInstant(value) {
  return value.replace(/\.([0-9]{1,3})$/, (_, ms) => Number(ms) ? "." + ms.replace(/0+$/, "") : "").replace(/T(\d\d:\d\d):00$/, "T$1");
}
function createDraft(task, now = Date.now()) {
  const seconds = task?.everySeconds ?? 3600;
  const unit = Object.keys(units).find((key) => seconds % units[key] === 0);
  const once = task?.kind === "after" || task?.kind === "at";
  const nextHour = new Date(Math.ceil((now + 36e5) / 6e4) * 6e4);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const start = localDateTime(nextHour).slice(0, 10).replaceAll("-", "") + "T090000";
  const dtstart = zone === "UTC" ? `DTSTART:${start}Z` : `DTSTART;TZID=${zone}:${start}`;
  const create = task?.target.kind === "session" ? void 0 : task?.target.create;
  return {
    title: task?.title ?? "",
    prompt: task?.prompt ?? "",
    kind: once ? "at" : task?.kind ?? "daily",
    at: localDateTime(once ? new Date(task.scheduledAt) : nextHour),
    time: task?.time?.replace(/\.000$/, "").replace(/^(\d\d:\d\d):00$/, "$1") ?? "09:00",
    timeZone: task?.timeZone ?? zone,
    localZone: zone,
    weekdays: task?.weekdays?.slice() ?? [1, 2, 3, 4, 5],
    interval: String(seconds / units[unit]),
    unit,
    expression: task?.expression ?? "0 9 * * 1-5",
    rrule: task?.rrule ?? `${dtstart}
RRULE:FREQ=WEEKLY;BYDAY=MO`,
    // workspaceId identifies a Workspace for a new destination. cwd is only the
    // directory of an ungrouped destination (or a pre-v3 stored target kept for display).
    target: task?.target.kind ?? "new_once",
    workspaceId: create?.workspaceId ?? "",
    cwd: create?.cwd ?? ""
  };
}
function timingOf(draft) {
  const { kind } = draft;
  const time_zone = draft.timeZone.trim();
  const time = draft.time.length === 5 ? draft.time + ":00" : draft.time;
  switch (kind) {
    case "at":
      return { kind, at: compactInstant(draft.at) };
    case "daily":
      return { kind, daily: { time, time_zone } };
    case "weekly":
      return { kind, weekly: { time, time_zone, weekdays: [...draft.weekdays].sort() } };
    case "every":
      return { kind, every_seconds: Number(draft.interval) * units[draft.unit] };
    case "cron":
      return { kind, cron: { expression: draft.expression.trim().replace(/\s+/g, " "), time_zone } };
    case "rrule":
      return { kind, rrule: draft.rrule.trim().replaceAll("\r\n", "\n") };
    default:
      return { kind };
  }
}
function validZone(zone) {
  if (zone !== "UTC" && !zone.includes("/")) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}
var cronBounds = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]];
function validCron(expression) {
  const fields = expression.split(" ");
  return fields.length === 5 && fields.every((field2, i) => {
    const [min, max] = cronBounds[i];
    return field2.split(",").every((atom) => {
      const match = /^(?:\*|(\d+)(?:-(\d+))?)(?:\/(\d+))?$/.exec(atom);
      if (!match) return false;
      const [, start, end, step] = match;
      if (step && (+step < 1 || start && !end)) return false;
      if (start && (+start < min || +start > max)) return false;
      return !end || +end >= +start && +end <= max;
    });
  });
}
function validRule(rule) {
  const [start, line, extra] = rule.split("\n");
  const match = /^DTSTART(?:;TZID=([^:;]+))?:(\d{8}T\d{6})(Z?)$/i.exec(start);
  if (extra !== void 0 || !match || !line?.toUpperCase().startsWith("RRULE:")) return false;
  if (match[1] ? match[3] || !validZone(match[1]) : !match[3]) return false;
  const date = match[2].replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)$/i, "$1-$2-$3T$4:$5:$6Z");
  if (!Number.isFinite(Date.parse(date)) || new Date(date).toISOString().replace(".000", "") !== date) return false;
  const parts = line.slice(6).toUpperCase().split(";");
  return parts.every((part) => /^[A-Z]+=[^=\s]+$/.test(part)) && parts.some((part) => /^FREQ=(MINUTELY|HOURLY|DAILY|WEEKLY|MONTHLY|YEARLY)$/.test(part));
}
function issue(field2, code) {
  return { field: field2, error: `edit.${code}` };
}
function validateTiming(timing, draft, now) {
  const { kind } = timing;
  if (!frequencies.includes(kind)) return issue("kind", "invalidKind");
  if (kind === "at") {
    const date = new Date(timing.at);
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
    if (!weekdays.length || new Set(weekdays).size !== weekdays.length || weekdays.some((n) => !Number.isInteger(n) || n < 1 || n > 7)) {
      return issue("weekdays", "invalidWeekdays");
    }
  }
  if (timing.cron && !validCron(timing.cron.expression)) return issue("expression", "invalidCron");
  if (kind === "rrule" && !validRule(timing.rrule)) return issue("rrule", "invalidRule");
}
function buildRequest(draft, task, now = Date.now()) {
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
  if (draft.workspaceId) target.create = { workspaceId: draft.workspaceId };
  else if (draft.cwd) target.create = { cwd: draft.cwd };
  return { request: { ...patch, target } };
}

// src/Editor.jsx
var editorI18n = {
  zh: {
    "edit.title": "\u4EFB\u52A1\u540D\u79F0",
    "edit.titleHint": "\u4F8B\u5982\uFF1A\u6574\u7406\u672C\u5468\u9879\u76EE\u8FDB\u5EA6",
    "edit.prompt": "\u4EFB\u52A1\u6307\u4EE4",
    "edit.promptHint": "\u8BF4\u660E\u8981\u505A\u4EC0\u4E48\u3001\u4F7F\u7528\u54EA\u4E9B\u8D44\u6599\uFF0C\u4EE5\u53CA\u5E0C\u671B\u5F97\u5230\u7684\u7ED3\u679C\u3002",
    "edit.kind": "\u6267\u884C\u9891\u7387",
    "edit.at": "\u4EC5\u4E00\u6B21",
    "edit.daily": "\u6BCF\u5929",
    "edit.weekly": "\u6BCF\u5468",
    "edit.every": "\u56FA\u5B9A\u95F4\u9694",
    "edit.cron": "Cron",
    "edit.rrule": "RRULE",
    "edit.when": "\u6267\u884C\u65F6\u95F4",
    "edit.zone": "\u65F6\u533A",
    "edit.zoneHint": "\u4F8B\u5982 Asia/Shanghai \u6216 UTC",
    "edit.weekdays": "\u6267\u884C\u65E5\uFF08\u53EF\u591A\u9009\uFF09",
    "edit.day1": "\u5468\u4E00",
    "edit.day2": "\u5468\u4E8C",
    "edit.day3": "\u5468\u4E09",
    "edit.day4": "\u5468\u56DB",
    "edit.day5": "\u5468\u4E94",
    "edit.day6": "\u5468\u516D",
    "edit.day7": "\u5468\u65E5",
    "edit.interval": "\u95F4\u9694",
    "edit.unit": "\u5355\u4F4D",
    "edit.days": "\u5929",
    "edit.hours": "\u5C0F\u65F6",
    "edit.minutes": "\u5206\u949F",
    "edit.seconds": "\u79D2",
    "edit.intervalHint": "\u6700\u77ED\u95F4\u9694\u4E3A 60 \u79D2\u3002\u66F4\u6539\u95F4\u9694\u540E\u4ECE\u4FDD\u5B58\u65F6\u91CD\u65B0\u8BA1\u65F6\u3002",
    "edit.expression": "Cron \u8868\u8FBE\u5F0F",
    "edit.cronHint": "\u5206 \u65F6 \u65E5 \u6708 \u661F\u671F\u3002\u4F8B\u5982 0 9 * * 1-5 \u8868\u793A\u5468\u4E00\u81F3\u5468\u4E94 09:00\u3002",
    "edit.rule": "RRULE \u89C4\u5219",
    "edit.ruleHint": "\u7B2C\u4E00\u884C DTSTART \u6307\u5B9A\u65F6\u533A\u548C\u5F00\u59CB\u65F6\u95F4\uFF0C\u7B2C\u4E8C\u884C RRULE \u6307\u5B9A\u91CD\u590D\u65B9\u5F0F\u3002",
    "edit.workspace": "\u5DE5\u4F5C\u533A",
    "edit.workspaceMissing": "\u5DE5\u4F5C\u533A\u5DF2\u5220\u9664",
    "edit.default": "\u4F7F\u7528 DSH \u9ED8\u8BA4\u76EE\u5F55",
    "edit.target": "\u6295\u9012\u65B9\u5F0F",
    "edit.new_once": "\u9996\u6B21\u65B0\u5EFA\uFF0C\u4E4B\u540E\u590D\u7528\u4F1A\u8BDD",
    "edit.new": "\u6BCF\u6B21\u65B0\u5EFA\u4F1A\u8BDD",
    "edit.session": "\u539F\u6709\u5173\u8054\u4F1A\u8BDD",
    "edit.keep": "\u4FDD\u7559\u539F\u5DE5\u4F5C\u533A\u4E0E\u4F1A\u8BDD\u8BBE\u7F6E",
    "edit.cancel": "\u53D6\u6D88",
    "edit.create": "\u521B\u5EFA\u4EFB\u52A1",
    "edit.save": "\u4FDD\u5B58\u4FEE\u6539",
    "edit.saving": "\u4FDD\u5B58\u4E2D\u2026",
    "edit.invalidTitle": "\u8BF7\u8F93\u5165 1 \u81F3 120 \u4E2A\u5B57\u7B26\u7684\u4EFB\u52A1\u540D\u79F0\u3002",
    "edit.invalidPrompt": "\u8BF7\u586B\u5199\u8981\u6267\u884C\u7684\u4EFB\u52A1\u6307\u4EE4\u3002",
    "edit.invalidKind": "\u8BF7\u9009\u62E9\u6267\u884C\u9891\u7387\u3002",
    "edit.invalidAt": "\u8BF7\u9009\u62E9\u6709\u6548\u7684\u672A\u6765\u65E5\u671F\u548C\u65F6\u95F4\u3002",
    "edit.invalidTime": "\u8BF7\u9009\u62E9\u6709\u6548\u7684\u6267\u884C\u65F6\u95F4\u3002",
    "edit.invalidZone": "\u8BF7\u586B\u5199\u6709\u6548\u7684\u65F6\u533A\uFF0C\u4F8B\u5982 Asia/Shanghai \u6216 UTC\u3002",
    "edit.invalidWeekdays": "\u8BF7\u81F3\u5C11\u9009\u62E9\u4E00\u4E2A\u6267\u884C\u65E5\u3002",
    "edit.invalidInterval": "\u8BF7\u8F93\u5165\u6B63\u6574\u6570\uFF0C\u95F4\u9694\u81F3\u5C11\u4E3A 60 \u79D2\u3002",
    "edit.invalidCron": "\u8BF7\u68C0\u67E5 Cron \u7684\u4E94\u4E2A\u5B57\u6BB5\uFF0C\u4EC5\u652F\u6301\u6570\u5B57\u3001*\u3001-\u3001/ \u548C\u9017\u53F7\u3002",
    "edit.invalidRule": "\u8BF7\u68C0\u67E5\u4E24\u884C\u89C4\u5219\uFF0C\u4F8B\u5982 DTSTART:20300101T090000Z \u548C RRULE:FREQ=DAILY\u3002",
    "edit.invalidTarget": "\u8BF7\u9009\u62E9\u4F1A\u8BDD\u6295\u9012\u65B9\u5F0F\u3002",
    "edit.unchanged": "\u5C1A\u672A\u4FEE\u6539\u4EFB\u52A1\u3002"
  },
  en: {
    "edit.title": "Task name",
    "edit.titleHint": "e.g. Summarize project progress",
    "edit.prompt": "Instructions",
    "edit.promptHint": "Describe the task, sources and expected result.",
    "edit.kind": "Frequency",
    "edit.at": "Once",
    "edit.daily": "Daily",
    "edit.weekly": "Weekly",
    "edit.every": "Fixed interval",
    "edit.cron": "Cron",
    "edit.rrule": "RRULE",
    "edit.when": "Run at",
    "edit.zone": "Time zone",
    "edit.zoneHint": "e.g. Asia/Shanghai or UTC",
    "edit.weekdays": "Run on (select one or more)",
    "edit.day1": "Mon",
    "edit.day2": "Tue",
    "edit.day3": "Wed",
    "edit.day4": "Thu",
    "edit.day5": "Fri",
    "edit.day6": "Sat",
    "edit.day7": "Sun",
    "edit.interval": "Every",
    "edit.unit": "Unit",
    "edit.days": "Days",
    "edit.hours": "Hours",
    "edit.minutes": "Minutes",
    "edit.seconds": "Seconds",
    "edit.intervalHint": "Minimum: 60 seconds. Changing the interval restarts the timer on save.",
    "edit.expression": "Cron expression",
    "edit.cronHint": "Minute, hour, day, month, weekday. For 09:00 on weekdays, use 0 9 * * 1-5.",
    "edit.rule": "RRULE definition",
    "edit.ruleHint": "Use DTSTART for the time and zone, then RRULE for the recurrence on the next line.",
    "edit.workspace": "Workspace",
    "edit.workspaceMissing": "Deleted workspace",
    "edit.default": "DSH default directory",
    "edit.target": "Destination",
    "edit.new_once": "Create once and reuse",
    "edit.new": "New session for each run",
    "edit.session": "Linked session",
    "edit.keep": "Workspace and destination unchanged",
    "edit.cancel": "Cancel",
    "edit.create": "Create task",
    "edit.save": "Save changes",
    "edit.saving": "Saving\u2026",
    "edit.invalidTitle": "Enter a task name of 1\u2013120 characters.",
    "edit.invalidPrompt": "Enter instructions for the task.",
    "edit.invalidKind": "Choose a frequency.",
    "edit.invalidAt": "Choose a valid date and time in the future.",
    "edit.invalidTime": "Choose a valid time.",
    "edit.invalidZone": "Enter a valid time zone, such as Asia/Shanghai or UTC.",
    "edit.invalidWeekdays": "Select at least one weekday.",
    "edit.invalidInterval": "Use a whole number and an interval of at least 60 seconds.",
    "edit.invalidCron": "Check all five Cron fields. Use numbers, *, -, / and commas.",
    "edit.invalidRule": "Check both lines, e.g. DTSTART:20300101T090000Z and RRULE:FREQ=DAILY.",
    "edit.invalidTarget": "Choose how to deliver the task.",
    "edit.unchanged": "No changes to save."
  }
};
function Editor({ task, workspaces, onSave, onCancel, busy, t }) {
  const [original] = import_react.default.useState(() => task);
  const [draft, setDraft] = import_react.default.useState(() => createDraft(original));
  const [issue2, setIssue] = import_react.default.useState(null);
  const zoneList = import_react.default.useId();
  const errorId = import_react.default.useId();
  const zoneOptions = import_react.default.useMemo(() => ["UTC", ...Intl.supportedValuesOf?.("timeZone") ?? []].map((name) => /* @__PURE__ */ import_react.default.createElement("option", { key: name, value: name })), []);
  function update(key, value) {
    setIssue(null);
    setDraft((prev) => ({ ...prev, [key]: value }));
  }
  function bind(name) {
    return {
      name,
      value: draft[name],
      disabled: busy,
      "aria-invalid": issue2?.field === name,
      "aria-describedby": issue2?.field === name ? errorId : void 0,
      onChange: (event) => update(name, event.target.value)
    };
  }
  function submit(event) {
    event.preventDefault();
    if (busy) return;
    const result = buildRequest(draft, original);
    if (result.error) {
      setIssue(result);
      if (result.field) event.currentTarget.elements.namedItem(result.field)?.focus?.();
      return;
    }
    setIssue(null);
    onSave(result.request);
  }
  const { kind } = draft;
  const selectedWorkspace = draft.workspaceId ? workspaces.find((w) => w.workspaceId === draft.workspaceId) : void 0;
  const workspaceLabel = (w) => w.title && w.title !== w.path ? `${w.title} \xB7 ${w.path}` : w.title || w.path || w.workspaceId;
  const zone = /* @__PURE__ */ import_react.default.createElement("label", { className: "ah-field" }, t("edit.zone"), /* @__PURE__ */ import_react.default.createElement("input", { ...bind("timeZone"), placeholder: t("edit.zoneHint"), list: zoneList, spellCheck: false }), /* @__PURE__ */ import_react.default.createElement("datalist", { id: zoneList }, zoneOptions));
  return /* @__PURE__ */ import_react.default.createElement("form", { className: "ah-editor", onSubmit: submit, noValidate: true, "aria-busy": busy }, /* @__PURE__ */ import_react.default.createElement("label", { className: "ah-field" }, t("edit.title"), /* @__PURE__ */ import_react.default.createElement("input", { ...bind("title"), required: true, placeholder: t("edit.titleHint"), autoFocus: true })), /* @__PURE__ */ import_react.default.createElement("label", { className: "ah-field" }, t("edit.prompt"), /* @__PURE__ */ import_react.default.createElement("textarea", { ...bind("prompt"), rows: 5, required: true, placeholder: t("edit.promptHint") })), /* @__PURE__ */ import_react.default.createElement("div", { className: "ah-pair" }, /* @__PURE__ */ import_react.default.createElement("label", { className: "ah-field" }, t("edit.kind"), /* @__PURE__ */ import_react.default.createElement("select", { ...bind("kind") }, frequencies.map((key) => /* @__PURE__ */ import_react.default.createElement("option", { key, value: key }, t(`edit.${key}`))))), kind === "at" && /* @__PURE__ */ import_react.default.createElement("label", { className: "ah-field" }, t("edit.when"), " (", draft.localZone, ")", /* @__PURE__ */ import_react.default.createElement("input", { ...bind("at"), type: "datetime-local", step: draft.at.includes(".") ? 1e-3 : 1 })), ["daily", "weekly", "cron"].includes(kind) && zone), (kind === "daily" || kind === "weekly") && /* @__PURE__ */ import_react.default.createElement("div", { className: "ah-pair" }, /* @__PURE__ */ import_react.default.createElement("label", { className: "ah-field" }, t("edit.when"), /* @__PURE__ */ import_react.default.createElement("input", { ...bind("time"), type: "time", step: draft.time.includes(".") ? 1e-3 : 1 })), kind === "weekly" && /* @__PURE__ */ import_react.default.createElement("div", { className: "ah-field", role: "group", "aria-label": t("edit.weekdays") }, /* @__PURE__ */ import_react.default.createElement("span", null, t("edit.weekdays")), /* @__PURE__ */ import_react.default.createElement("div", { style: { display: "flex", flexWrap: "wrap", gap: 4 } }, [1, 2, 3, 4, 5, 6, 7].map((day) => {
    const selected = draft.weekdays.includes(day);
    return /* @__PURE__ */ import_react.default.createElement(
      "button",
      {
        key: day,
        type: "button",
        name: day === 1 ? "weekdays" : void 0,
        style: { paddingInline: 6 },
        disabled: busy,
        "aria-pressed": selected,
        className: selected ? "ah-primary" : void 0,
        onClick: () => update("weekdays", selected ? draft.weekdays.filter((d) => d !== day) : [...draft.weekdays, day])
      },
      t(`edit.day${day}`)
    );
  })))), kind === "every" && /* @__PURE__ */ import_react.default.createElement(import_react.default.Fragment, null, /* @__PURE__ */ import_react.default.createElement("div", { className: "ah-pair" }, /* @__PURE__ */ import_react.default.createElement("label", { className: "ah-field" }, t("edit.interval"), /* @__PURE__ */ import_react.default.createElement("input", { ...bind("interval"), type: "number", min: "1", step: "1" })), /* @__PURE__ */ import_react.default.createElement("label", { className: "ah-field" }, t("edit.unit"), /* @__PURE__ */ import_react.default.createElement("select", { ...bind("unit") }, Object.keys(units).map((key) => /* @__PURE__ */ import_react.default.createElement("option", { key, value: key }, t(`edit.${key}`)))))), /* @__PURE__ */ import_react.default.createElement("div", { className: "ah-note" }, t("edit.intervalHint"))), kind === "cron" && /* @__PURE__ */ import_react.default.createElement("label", { className: "ah-field" }, t("edit.expression"), /* @__PURE__ */ import_react.default.createElement("input", { ...bind("expression"), spellCheck: false }), /* @__PURE__ */ import_react.default.createElement("span", { className: "ah-note" }, t("edit.cronHint"))), kind === "rrule" && /* @__PURE__ */ import_react.default.createElement("label", { className: "ah-field" }, t("edit.rule"), /* @__PURE__ */ import_react.default.createElement("textarea", { ...bind("rrule"), rows: 3, spellCheck: false }), /* @__PURE__ */ import_react.default.createElement("span", { className: "ah-note" }, t("edit.ruleHint"))), original ? /* @__PURE__ */ import_react.default.createElement("div", { className: "ah-note", style: { overflowWrap: "anywhere" } }, t("edit.keep"), " \xB7 ", t(`edit.${draft.target}`), selectedWorkspace ? ` \xB7 ${workspaceLabel(selectedWorkspace)}` : draft.workspaceId ? ` \xB7 ${t("edit.workspaceMissing")}` : draft.cwd ? ` \xB7 ${draft.cwd}` : "") : /* @__PURE__ */ import_react.default.createElement("div", { className: "ah-pair" }, /* @__PURE__ */ import_react.default.createElement("label", { className: "ah-field" }, t("edit.workspace"), /* @__PURE__ */ import_react.default.createElement("select", { ...bind("workspaceId"), title: selectedWorkspace ? workspaceLabel(selectedWorkspace) : draft.workspaceId ? t("edit.workspaceMissing") : t("edit.default") }, /* @__PURE__ */ import_react.default.createElement("option", { value: "" }, t("edit.default")), workspaces.map((w) => /* @__PURE__ */ import_react.default.createElement("option", { key: w.workspaceId, value: w.workspaceId }, workspaceLabel(w))), draft.workspaceId && !selectedWorkspace && /* @__PURE__ */ import_react.default.createElement("option", { value: draft.workspaceId }, t("edit.workspaceMissing")))), /* @__PURE__ */ import_react.default.createElement("label", { className: "ah-field" }, t("edit.target"), /* @__PURE__ */ import_react.default.createElement("select", { ...bind("target") }, /* @__PURE__ */ import_react.default.createElement("option", { value: "new_once" }, t("edit.new_once")), /* @__PURE__ */ import_react.default.createElement("option", { value: "new" }, t("edit.new"))))), issue2 && /* @__PURE__ */ import_react.default.createElement("div", { role: "alert", className: "ah-error", id: errorId }, t(issue2.error)), /* @__PURE__ */ import_react.default.createElement("div", { className: "ah-actions" }, /* @__PURE__ */ import_react.default.createElement("button", { type: "button", disabled: busy, onClick: () => onCancel() }, t("edit.cancel")), /* @__PURE__ */ import_react.default.createElement("button", { type: "submit", disabled: busy, className: "ah-primary" }, busy ? t("edit.saving") : original ? t("edit.save") : t("edit.create"))));
}

// src/calendar.js
var DAY = 864e5;
var WEEK = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
var ascending = (a, b) => a - b;
var pad = (n) => String(n).padStart(2, "0");
function check(ok) {
  if (!ok) throw new RangeError("Unsupported schedule projection");
}
function slices(dates, timeZone) {
  check(timeZone);
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" });
  function offset(t) {
    const text = fmt.formatToParts(t).find((p) => p.type === "timeZoneName").value;
    if (text === "GMT") return 0;
    const [, sign, h, m, s = 0] = /^GMT([+-])(\d+):(\d+)(?::(\d+))?$/.exec(text);
    return (sign === "-" ? -1e3 : 1e3) * (h * 3600 + m * 60 + Number(s));
  }
  const result = [];
  let prev = -Infinity, shift = offset(dates[0].from);
  for (const { key, from, to } of dates) {
    let emit = function(a, b) {
      let lo = Math.max(prev, a + shift);
      prev = Math.max(prev, b + shift);
      while (lo < prev) {
        const day = Math.floor(lo / DAY) * DAY;
        const hi = Math.min(day + DAY, prev);
        result.push({ key, day, lo, hi, shift });
        lo = hi;
      }
    };
    const next2 = offset(to);
    if (shift === next2) emit(from, to);
    else {
      let a = from, b = to;
      while (b - a > 1) {
        const mid = Math.floor((a + b) / 2);
        if (offset(mid) === shift) a = mid;
        else b = mid;
      }
      emit(from, b);
      shift = next2;
      emit(b, to);
    }
  }
  return result;
}
function field(text, min, max) {
  const values = /* @__PURE__ */ new Set();
  for (const part of text.split(",")) {
    const [, a, b, step = "1"] = /^(\*|\d+)(?:-(\d+))?(?:\/(\d+))?$/.exec(part);
    const lo = a === "*" ? min : +a, hi = a === "*" ? max : +(b ?? a);
    check(lo >= min && lo <= hi && hi <= max && +step > 0 && Number.isSafeInteger(+step));
    check(a === "*" ? !b : b || !part.includes("/"));
    for (let i = lo; i <= hi; i += +step) values.add(i);
  }
  return [...values].sort(ascending);
}
function clocks(hours, minutes, second = 0) {
  return hours.flatMap((h) => minutes.map((m) => ((h * 60 + m) * 60 + second) * 1e3));
}
function cron(expression, zone) {
  check(expression.length <= 1024);
  const parts = expression.split(/\s+/);
  check(parts.length === 5);
  const [mins, hours, dates, months, weekdays] = parts.map((s, i) => field(s, [0, 0, 1, 1, 0][i], [59, 23, 31, 12, 7][i]));
  const both = parts[2].startsWith("*") || parts[4].startsWith("*");
  const week = weekdays.map((day) => day % 7);
  return { zone, times: clocks(hours, mins), matches(date) {
    const dom = dates.includes(date.getUTCDate());
    const dow = week.includes(date.getUTCDay());
    return months.includes(date.getUTCMonth() + 1) && (both ? dom && dow : dom || dow);
  } };
}
function basic(text) {
  const [, y, m, d, h, min, s] = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)$/.exec(text);
  const time = Date.parse(`${y}-${m}-${d}T${h}:${min}:${s}Z`);
  check(new Date(time).toISOString().slice(0, 19).replace(/[-:]/g, "") === text);
  return time;
}
function recurrence(text) {
  check(text.length <= 2048);
  const [, tz, stamp, z, fields] = /^DTSTART(?:;TZID=([^:;]+))?:(\d{8}T\d{6})(Z?)\r?\nRRULE:(.+)$/.exec(text);
  check(Boolean(z) !== Boolean(tz));
  const p = /* @__PURE__ */ Object.create(null);
  for (const part of fields.split(";")) {
    const [, key, value] = /^(FREQ|INTERVAL|COUNT|UNTIL|WKST|BYDAY|BYHOUR|BYMINUTE|BYSECOND|BYMONTHDAY|BYSETPOS)=(.+)$/.exec(part);
    check(!p[key]);
    p[key] = value;
  }
  const start = basic(stamp), anchor = new Date(start);
  const n = Number(p.INTERVAL ?? 1), count = Number(p.COUNT ?? Infinity);
  check(Number.isSafeInteger(n) && n > 0 && !(p.COUNT && p.UNTIL));
  check(!p.COUNT || Number.isInteger(count) && count > 0 && count <= 1e3);
  const until = p.UNTIL ? basic(/^(.*)Z$/.exec(p.UNTIL)[1]) : Infinity;
  const rule = { zone: tz || "UTC", start, until, count };
  if (p.FREQ === "MINUTELY" || p.FREQ === "HOURLY") {
    const step = n * (p.FREQ === "MINUTELY" ? 6e4 : 36e5);
    check(Number.isSafeInteger(step) && !Object.keys(p).some((k) => k.startsWith("BY")));
    return { ...rule, step };
  }
  check(["DAILY", "WEEKLY", "MONTHLY"].includes(p.FREQ));
  const numbers = (s, fallback, max) => {
    if (!s) return [fallback];
    check(/^\d+(,\d+)*$/.test(s));
    return field(s, 0, max);
  };
  const hours = numbers(p.BYHOUR, anchor.getUTCHours(), 23);
  const minutes = numbers(p.BYMINUTE, anchor.getUTCMinutes(), 59);
  const seconds = numbers(p.BYSECOND, anchor.getUTCSeconds(), 59);
  const times = clocks(hours, minutes, seconds[0]);
  check(seconds.length === 1);
  const firstDay = Math.floor(start / DAY);
  const weekStart = WEEK.indexOf(p.WKST ?? "MO");
  const week = (day) => Math.floor((day + 4 - weekStart) / 7);
  const weekdays = p.BYDAY?.split(",") ?? (p.FREQ === "WEEKLY" ? [WEEK[anchor.getUTCDay()]] : WEEK);
  check(weekStart >= 0 && weekdays.every((name) => WEEK.includes(name)));
  if (p.FREQ === "MONTHLY") {
    const [, day, clamp] = /^(-1|[1-9]|[12]\d|3[01])(,-1)?$/.exec(p.BYMONTHDAY ?? anchor.getUTCDate());
    check(!p.BYDAY && (clamp ? p.BYSETPOS === "1" && times.length === 1 : !p.BYSETPOS));
    return { ...rule, times, matches(date) {
      const delta = (date.getUTCFullYear() - anchor.getUTCFullYear()) * 12 + date.getUTCMonth() - anchor.getUTCMonth();
      const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
      return delta % n === 0 && date.getUTCDate() === (+day === -1 ? last : clamp ? Math.min(last, +day) : +day);
    } };
  }
  check(!p.BYMONTHDAY && !p.BYSETPOS);
  return { ...rule, times, matches(date) {
    const day = date.getTime() / DAY;
    const delta = p.FREQ === "WEEKLY" ? week(day) - week(firstDay) : day - firstDay;
    return delta % n === 0 && weekdays.includes(WEEK[date.getUTCDay()]);
  } };
}
function projection(task, start) {
  const zone = task.timeZone;
  if (task.kind === "every") {
    const step = task.everySeconds * 1e3;
    check(Number.isSafeInteger(task.everySeconds) && Number.isSafeInteger(step) && step >= 6e4);
    return { zone: "UTC", start, step };
  }
  if (task.kind === "cron") return cron(task.expression, zone);
  if (task.kind === "rrule") return recurrence(task.rrule);
  check(task.kind === "daily" || task.kind === "weekly");
  const time = Date.parse(`1970-01-01T${task.time}Z`);
  check(time >= 0 && time < DAY);
  const week = task.kind === "weekly" ? task.weekdays : null;
  if (task.kind === "weekly") check(Array.isArray(week) && week.length && week.every((w) => Number.isInteger(w) && w >= 1 && w <= 7));
  return { zone, times: [time], matches: (date) => !week || week.includes(date.getUTCDay() || 7) };
}
function lowerBound(times, t) {
  let lo = 0, hi = times.length;
  while (lo < hi) {
    const mid = lo + hi >>> 1;
    if (times[mid] < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
function expand(rule, windows, due, add) {
  const { start = -Infinity, until = Infinity, times, step } = rule;
  let remaining = rule.count ?? Infinity;
  for (const { key, day, lo, hi, shift } of windows) {
    const a = Math.max(lo, start), b = Math.min(hi, until + shift + 1);
    if (a >= b || !step && !rule.matches(new Date(day))) continue;
    const index = (t) => step ? Math.ceil((t - start) / step) : lowerBound(times, t - day);
    const left = index(a), right = Math.min(index(b), left + remaining);
    remaining -= right - left;
    const first = index(Math.max(a, due + shift + 1));
    if (key && first < right) {
      add(key, (step ? start + step * first : day + times[first]) - shift, right - first);
    }
    if (!remaining) break;
  }
}
function monthPlan(tasks, year, month) {
  const days = {}, limited = [], cache = /* @__PURE__ */ new Map();
  const local = (d, m = month) => {
    const date = /* @__PURE__ */ new Date(0);
    date.setHours(0, 0, 0, 0);
    return date.setFullYear(year, m - 1, d);
  };
  const start = local(1), end = local(1, month + 1);
  const prefix = `${String(year).padStart(4, "0")}-${pad(month)}`;
  const dates = [];
  for (let d = 1; d <= 31 && local(d) < end; d++) {
    dates.push({ key: `${prefix}-${pad(d)}`, from: local(d), to: local(d + 1) });
  }
  function windows(rule) {
    const history = rule.count < Infinity && rule.start < start + DAY;
    check(!history || start - rule.start <= 366 * DAY);
    const key = `${rule.zone}:${history}`;
    if (!cache.has(key)) {
      const past = [];
      for (let d = history ? -368 : 0; d <= 0; d++) past.push({ from: local(d), to: local(d + 1) });
      cache.set(key, slices([...past, ...dates], rule.zone));
    }
    return cache.get(key);
  }
  for (const task of tasks) {
    let add = function(key, first, count) {
      const row = rows.get(key);
      if (row) row.count += count;
      else rows.set(key, { id, first, count });
    };
    if (task.status !== "active") continue;
    const { id, kind } = task;
    const anchor = Date.parse(task.scheduledAt);
    const due = Math.max(anchor, Date.parse(task.deliveryFloorEndsAt ?? task.scheduledAt));
    if (!Number.isFinite(due) || due >= end) continue;
    const rows = /* @__PURE__ */ new Map();
    const committed = dates.find((d) => due >= d.from && due < d.to);
    if (committed) add(committed.key, due, 1);
    if (kind !== "at" && kind !== "after") {
      try {
        const rule = projection(task, anchor);
        if (rule.count !== 1) expand(rule, windows(rule), due, add);
      } catch {
        limited.push(id);
        rows.clear();
        if (committed) add(committed.key, due, 1);
      }
    }
    for (const [key, row] of rows) (days[key] ??= []).push(row);
  }
  for (const rows of Object.values(days)) rows.sort((a, b) => a.first - b.first);
  return { days, limited };
}

// src/model.js
var storageKey = "local.automationHub.labels.v1";
var defaultFilter = { search: "", state: "all", group: "", tag: "", workspace: "" };
var targetId = (task) => task.target.kind === "new" ? task.lastDelivery?.targetSessionId : task.target.sessionId;
var next = (task) => Math.max(Date.parse(task.scheduledAt), Date.parse(task.deliveryFloorEndsAt) || 0);
var uniq = (values) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
var splitTags = (text) => uniq(String(text ?? "").split(/[,，、]/).map((v) => v.trim()));
function readLabels(store) {
  try {
    const entries = JSON.parse(store.getItem(storageKey) ?? "[]");
    if (!Array.isArray(entries) || entries.some((row) => !Array.isArray(row) || typeof row[0] !== "string" || typeof row[1]?.group !== "string" || !Array.isArray(row[1].tags) || row[1].tags.some((v) => typeof v !== "string"))) throw Error("metadata");
    return new Map(entries);
  } catch {
    return /* @__PURE__ */ new Map();
  }
}
function writeLabels(store, ids, { group, tags, add = false }) {
  const data = readLabels(store);
  for (const id of ids) {
    const old = data.get(id) ?? { group: "", tags: [] };
    const item = { group: group === void 0 ? old.group : group.trim(), tags: add ? uniq([...old.tags, ...tags]) : uniq(tags) };
    if (item.tags.length || item.group) data.set(id, item);
    else data.delete(id);
  }
  store.setItem(storageKey, JSON.stringify([...data]));
  return data;
}
function describeTasks(tasks, labels, workspaces, sessions, workspaceReady = true) {
  const byId = new Map(workspaces.map((w) => [w.workspaceId, w]));
  const bySession = new Map(workspaces.flatMap((w) => (w.sessionIds ?? []).map((id) => [id, w.workspaceId])));
  const order = { active: 0, paused: 1, ended: 2 };
  return tasks.map((task) => {
    const sid = targetId(task);
    let workspaceId = "";
    let path = "";
    if (task.target.kind === "session") {
      workspaceId = bySession.get(sid) || "";
      path = byId.get(workspaceId)?.path || sessions?.byId?.[sid]?.cwd || "";
    } else {
      const create = task.target.create ?? {};
      if (create.workspaceId) {
        workspaceId = create.workspaceId;
        path = byId.get(workspaceId)?.path || "";
      } else if (create.cwd) {
        path = create.cwd;
      }
    }
    const workspace = byId.get(workspaceId);
    const { group, tags } = labels.get(task.id) ?? { group: "", tags: [] };
    return {
      task,
      group,
      tags,
      workspaceId,
      path: path || "",
      workspace: workspace ? workspace.title || workspace.path || workspaceId : "",
      workspaceMissing: Boolean(workspaceReady && workspaceId && !workspace)
    };
  }).sort((a, b) => order[a.task.status] - order[b.task.status] || next(a.task) - next(b.task));
}
function filterRows(rows, { search, state, group, tag, workspace }) {
  const q = search.trim().toLocaleLowerCase();
  return rows.filter((row) => (state === "all" || state === row.task.status) && (!group || (group === "-" ? !row.group : row.group === group)) && (!tag || row.tags.includes(tag)) && (!workspace || (workspace === "-" ? !row.workspaceId : row.workspaceId === workspace)) && (!q || [row.task.title, row.task.prompt, row.task.id, targetId(row.task), row.group, ...row.tags, row.workspace, row.path].some((value) => String(value ?? "").toLocaleLowerCase().includes(q))));
}
function eligible(task, action) {
  if (task.executionActive) return false;
  return action === "delete" || action === "pause" && task.status === "active" || action === "resume" && task.status === "paused";
}
async function unwrap(promise) {
  let result;
  try {
    result = await promise;
  } catch {
    throw Error("unconfirmed");
  }
  if (!result?.ok) throw Error(result?.error?.details?.code || result?.error?.code || "unconfirmed");
  if (result.value?.code) throw Error(result.value.code);
  return result.value;
}
function createApi(ctx) {
  const service = ctx.remote.schedule;
  return {
    catalog: () => unwrap(service.catalog()),
    history: (id, before) => unwrap(service.history({ id, limit: 20, ...before ? { before } : {} })),
    save: (editing, request) => unwrap(editing ? service.edit(request) : service.create(request)),
    edit: (request) => unwrap(service.edit(request)),
    run: async (task) => {
      const current = await unwrap(service.view({ id: task.id }));
      if (current.updatedAt !== task.updatedAt || current.prompt !== task.prompt || current.title !== task.title) throw Error("schedule_conflict");
      if (current.executionActive || current.deliveryFloorEndsAt && Date.parse(current.deliveryFloorEndsAt) > Date.now()) throw Error("schedule_execution_pending");
      return unwrap(service.run({ id: task.id }));
    },
    open: (id) => {
      const sessions = ctx.sessions.list.getSnapshot(), workspaces = ctx.workspaces.list.getSnapshot();
      if (!id || workspaces.state === "error" || sessions.phase === "pending" || workspaces.phase === "pending" || !sessions.ids.includes(id) || workspaces.archivedSessionIds.includes(id)) return false;
      ctx.uiWorkspace.openSession(id);
      return true;
    },
    subscribe: (listener) => {
      const changed = ctx.remote.$on("schedule/changed", listener);
      const reset = ctx.on("connection/reset", listener);
      return () => {
        changed();
        reset();
      };
    }
  };
}
async function batch(api, action, tasks, progress) {
  const ok = [], failed = [];
  for (const task of tasks) {
    try {
      if (!eligible(task, action)) throw Error("ineligible");
      const base = { id: task.id, expectedUpdatedAt: task.updatedAt ?? null };
      await api.edit(action === "delete" ? { ...base, action } : { ...base, action: "update", patch: { active: action === "resume" } });
      ok.push(task.id);
    } catch (error) {
      failed.push({ id: task.id, title: task.title, code: error.message });
    }
    progress?.(ok.length + failed.length);
  }
  return { ok, failed };
}
function localDayKey(date) {
  const d = date instanceof Date ? date : new Date(date);
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}
function scheduleZone(task) {
  if (task?.timeZone) return task.timeZone;
  const match = /^DTSTART(?:;TZID=([^:;]+))?:[^\n]*$/m.exec(task?.rrule ?? "");
  if (!match) return null;
  if (match[1]) return match[1];
  return /Z$/m.test(task.rrule.split("\n")[0]) ? "UTC" : null;
}
function errorKey(code) {
  const value = String(code ?? "unknown");
  if (value === "schedule_conflict" || value === "conflict") return "error.conflict";
  if (value === "schedule_not_found" || value === "not_found") return "error.missing";
  if (value === "schedule_execution_pending" || value === "pending") return "error.pending";
  if (value === "schedule_target_archived" || value === "schedule/target-archived" || value === "archived") return "error.archived";
  if (value === "workspace/not-found" || value === "workspace_not_found") return "error.workspaceMissing";
  if (value === "not_future") return "error.notFuture";
  if (value === "invalid_time_zone") return "error.invalidZone";
  if (["invalid_rule", "invalid_selector", "frequency_too_high", "time_out_of_range", "schedule/input-invalid"].includes(value)) return "error.invalidRule";
  if (value === "invalid_prompt") return "error.invalidPrompt";
  if (value === "ineligible") return "error.ineligible";
  if (value === "unconfirmed" || value === "unknown") return "error.unconfirmed";
  return "error.unknown";
}
function createCatalogSource(load) {
  let state = { tasks: [], phase: "loading", error: null, refreshing: false };
  let pending = null;
  let queued = false;
  const listeners = /* @__PURE__ */ new Set();
  const emit = () => {
    for (const listener of [...listeners]) listener();
  };
  const refresh = () => {
    if (pending) {
      queued = true;
      return pending;
    }
    pending = (async () => {
      let ok = false;
      do {
        queued = false;
        state = { ...state, refreshing: true, error: null, phase: state.tasks.length ? "ready" : "loading" };
        emit();
        try {
          const tasks = await load();
          state = { tasks: Array.isArray(tasks) ? tasks : [], phase: "ready", error: null, refreshing: false };
          ok = true;
        } catch (error) {
          state = { ...state, phase: "error", error: error?.message || "unknown", refreshing: false };
          ok = false;
        }
      } while (queued);
      pending = null;
      emit();
      return ok;
    })();
    return pending;
  };
  return {
    refresh,
    getSnapshot: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}

// src/client.jsx
var CSS = [
  ".ah-page{width:100%;height:100%;overflow:auto;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:14px/1.45 system-ui,sans-serif}",
  ".ah-wrap{max-width:1120px;margin:0 auto;padding:24px 32px 48px}",
  ".ah-head,.ah-actions,.ah-tabs,.ah-filters,.ah-batch,.ah-row-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}",
  ".ah-head{justify-content:space-between;margin-bottom:18px}.ah-title{font-size:24px;margin:0}.ah-sub,.ah-note,.ah-meta{color:var(--dsw-alias-label-secondary)}",
  ".ah-button,.ah-select,.ah-input,.ah-textarea{border:1px solid var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-layer-1,var(--dsw-alias-bg-base));color:inherit;border-radius:8px;padding:7px 10px;font:inherit}.ah-button{cursor:pointer}.ah-button:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}.ah-button:disabled{opacity:.45;cursor:not-allowed}",
  ".ah-button:focus-visible,.ah-select:focus-visible,.ah-input:focus-visible,.ah-textarea:focus-visible,.ah-event:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}",
  ".ah-primary{background:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-label-primary-foreground);border:0}.ah-danger{color:var(--dsw-alias-state-error-primary);border-color:currentColor}",
  ".ah-editor{display:grid;gap:14px}.ah-field{display:grid;gap:6px;min-width:0}.ah-field input,.ah-field textarea,.ah-field select{min-width:0;width:100%;box-sizing:border-box}.ah-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;min-width:0}",
  ".ah-statgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px}.ah-stat{border:1px solid var(--dsw-alias-border-l3);border-radius:10px;padding:10px 14px}.ah-stat b{display:block;font-size:22px}.ah-stat span{color:var(--dsw-alias-label-secondary)}",
  ".ah-tabs{border-bottom:1px solid var(--dsw-alias-border-l3);margin-bottom:12px}.ah-tab{border:0;background:transparent;color:var(--dsw-alias-label-secondary);padding:9px 14px;cursor:pointer;border-bottom:2px solid transparent}.ah-tab.on{color:inherit;border-color:var(--dsw-alias-state-business-primary)}",
  ".ah-filters,.ah-batch{padding:10px 0}.ah-search{min-width:220px;flex:1}.ah-filter{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--dsw-alias-label-secondary)}.ah-filter select{max-width:220px}",
  ".ah-list{list-style:none;padding:0;margin:0;border:1px solid var(--dsw-alias-border-l3);border-radius:10px;overflow:hidden}.ah-row{display:grid;grid-template-columns:28px minmax(0,1fr) auto;gap:10px;align-items:center;padding:13px 14px;border-bottom:1px solid var(--dsw-alias-border-l3)}.ah-row:last-child{border:0}.ah-row:hover{background:var(--dsw-alias-interactive-bg-hover)}",
  ".ah-name{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ah-meta{display:flex;gap:7px;flex-wrap:wrap;font-size:12px;margin-top:3px}.ah-chip{border-radius:999px;padding:2px 7px;background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base))}.ah-chip.ok{color:var(--dsw-alias-state-success-primary)}.ah-chip.warn{color:var(--dsw-alias-state-warn-label)}",
  ".ah-empty,.ah-detail{padding:28px;text-align:center;color:var(--dsw-alias-label-secondary)}.ah-error{color:var(--dsw-alias-state-error-primary);padding:8px 0}.ah-banner{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.ah-failures{margin:8px 0;padding:10px 14px;border:1px solid var(--dsw-alias-state-error-primary);border-radius:8px;color:var(--dsw-alias-state-error-primary)}.ah-failures ul{margin:6px 0 0;padding-left:20px}",
  ".ah-modal{position:fixed;inset:0;background:var(--dsw-alias-bg-overlay);display:grid;place-items:center;padding:20px;z-index:20}.ah-dialog{width:min(720px,100%);max-height:90vh;overflow:auto;background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l2);border-radius:14px;padding:22px;box-sizing:border-box;outline:none}.ah-dialog h2{margin:0 0 16px;font-size:18px}.ah-confirm-list{max-height:160px;overflow:auto;padding-left:20px}",
  ".ah-calendar{display:grid;grid-template-columns:repeat(7,minmax(110px,1fr));border:1px solid var(--dsw-alias-border-l3);border-radius:10px;overflow:auto}.ah-calendar>*:nth-child(7n){border-right:0}.ah-weekday{text-align:center;padding:8px 4px;color:var(--dsw-alias-label-secondary);border-right:1px solid var(--dsw-alias-border-l3);border-bottom:1px solid var(--dsw-alias-border-l3);font-size:12px;font-weight:500}.ah-day{min-height:112px;padding:7px;border-right:1px solid var(--dsw-alias-border-l3);border-bottom:1px solid var(--dsw-alias-border-l3)}.ah-day.other{opacity:.45}.ah-day.today{box-shadow:inset 0 0 0 1px var(--dsw-alias-state-business-primary)}.ah-daynum{color:var(--dsw-alias-label-secondary);font-size:12px}",
  ".ah-event{display:block;width:100%;text-align:left;border:0;color:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:4px;padding:3px 5px;border-radius:5px;background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 18%,transparent);font-size:12px;line-height:1.5;font-family:inherit;cursor:pointer}.ah-event:hover{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 28%,transparent)}",
  ".ah-history-item{margin:10px 0;padding:10px;border:1px solid var(--dsw-alias-border-l3);border-radius:8px;overflow-wrap:anywhere}.ah-history-prompt{margin-top:4px;white-space:pre-wrap}.ah-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}",
  "@media(max-width:760px){.ah-wrap{padding:18px 16px}.ah-head{align-items:flex-start;flex-direction:column}.ah-statgrid{grid-template-columns:repeat(2,1fr)}.ah-row{grid-template-columns:24px minmax(0,1fr)}.ah-row-actions{grid-column:2}.ah-pair{grid-template-columns:1fr}}"
].join("");
function showTime(value, zone) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "\u2014";
  const tz = zone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  try {
    return new Intl.DateTimeFormat(void 0, { dateStyle: "medium", timeStyle: "short", timeZone: tz }).format(new Date(n)) + " \xB7 " + tz;
  } catch {
    return new Date(n).toLocaleString();
  }
}
function HubIcon({ size = 20 }) {
  return /* @__PURE__ */ import_react2.default.createElement("svg", { width: size, height: size, viewBox: "0 0 36 36", fill: "none", "aria-hidden": "true" }, /* @__PURE__ */ import_react2.default.createElement("path", { d: "M14 26H10.5A3.5 3.5 0 0 1 7 22.5V12a3.5 3.5 0 0 1 3.5-3.5h12A3.5 3.5 0 0 1 26 12v2M7 14h13M12 6.5V10M21 6.5V10", stroke: "currentColor", strokeWidth: "2.3", strokeLinecap: "round" }), /* @__PURE__ */ import_react2.default.createElement("circle", { cx: "22.7", cy: "22.6", r: "6.6", stroke: "currentColor", strokeWidth: "2.3" }), /* @__PURE__ */ import_react2.default.createElement("path", { d: "M22.7 19.1v3.8l2.4 1.5", stroke: "currentColor", strokeWidth: "2.3", strokeLinecap: "round" }));
}
function Modal({ title, busy, onClose, children }) {
  const titleId = (0, import_react2.useId)();
  const dialogRef = (0, import_react2.useRef)(null);
  const closeRef = (0, import_react2.useRef)(onClose);
  const busyRef = (0, import_react2.useRef)(busy);
  const previousRef = (0, import_react2.useRef)(typeof document !== "undefined" ? document.activeElement : null);
  closeRef.current = onClose;
  busyRef.current = busy;
  (0, import_react2.useEffect)(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.contains(document.activeElement)) dialog.focus();
    function onKeyDown(event) {
      if (event.key === "Escape") {
        if (busyRef.current) return;
        event.preventDefault();
        event.stopPropagation();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const node = dialogRef.current;
      if (!node) return;
      const items = [...node.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null && !el.hasAttribute("hidden"));
      if (!items.length) {
        event.preventDefault();
        node.focus();
        return;
      }
      const first = items[0], last = items[items.length - 1], active = document.activeElement;
      if (!node.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      const previous = previousRef.current;
      queueMicrotask(() => {
        if (previous && previous.isConnected && typeof previous.focus === "function") return previous.focus();
        const fallback = document.querySelector(".ah-title");
        if (fallback) {
          fallback.tabIndex = -1;
          fallback.focus();
        }
      });
    };
  }, []);
  return /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-modal", onMouseDown: (event) => {
    if (event.target === event.currentTarget && !busy) onClose();
  } }, /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-dialog", ref: dialogRef, role: "dialog", "aria-modal": "true", "aria-labelledby": titleId, tabIndex: -1 }, /* @__PURE__ */ import_react2.default.createElement("h2", { id: titleId }, title), children));
}
function Row({ row, checked, busy, toggle, onEdit, onRun, onPause, onResume, onDelete, onHistory, onOpen, t }) {
  const task = row.task;
  const sid = targetId(task);
  const locked = busy || task.executionActive;
  return /* @__PURE__ */ import_react2.default.createElement("li", { className: "ah-row" }, /* @__PURE__ */ import_react2.default.createElement("input", { type: "checkbox", checked, disabled: busy, onChange: () => toggle(task.id), "aria-label": task.title }), /* @__PURE__ */ import_react2.default.createElement("div", null, /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-name" }, task.title), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-meta" }, /* @__PURE__ */ import_react2.default.createElement("span", { className: "ah-chip " + (task.status === "active" ? "ok" : "warn") }, t(task.status)), task.executionActive && /* @__PURE__ */ import_react2.default.createElement("span", { className: "ah-chip warn" }, t("running")), /* @__PURE__ */ import_react2.default.createElement("span", null, t("nextAt", { time: showTime(next(task), scheduleZone(task)) })), row.workspace && /* @__PURE__ */ import_react2.default.createElement("span", null, row.workspace), row.workspaceMissing && /* @__PURE__ */ import_react2.default.createElement("span", { className: "ah-chip warn" }, t("workspaceMissing")), !row.workspace && !row.workspaceMissing && row.path && /* @__PURE__ */ import_react2.default.createElement("span", null, row.path), row.group && /* @__PURE__ */ import_react2.default.createElement("span", null, row.group), row.tags.map((tag) => /* @__PURE__ */ import_react2.default.createElement("span", { className: "ah-chip", key: tag }, "#", tag)), /* @__PURE__ */ import_react2.default.createElement("span", { title: task.prompt }, task.prompt))), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-row-actions" }, /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", disabled: busy, onClick: onEdit }, t("edit")), task.status === "active" && /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", disabled: locked, onClick: onPause }, t("pause")), task.status === "paused" && /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", disabled: locked, onClick: onResume }, t("resume")), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", disabled: locked, onClick: onRun }, t("run")), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", disabled: busy, onClick: onHistory }, t("history")), sid && /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", disabled: busy, onClick: onOpen }, t("open")), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button ah-danger", disabled: locked, onClick: onDelete }, t("delete"))));
}
function Hub({ source, api, sessions, workspaces, t }) {
  const catalog = (0, import_react2.useSyncExternalStore)(source.subscribe, source.getSnapshot, source.getSnapshot);
  const tasks = catalog.tasks;
  const ss = (0, import_react2.useSyncExternalStore)((cb) => sessions.subscribe(cb), () => sessions.getSnapshot(), () => sessions.getSnapshot());
  const ws = (0, import_react2.useSyncExternalStore)((cb) => workspaces.subscribe(cb), () => workspaces.getSnapshot(), () => workspaces.getSnapshot());
  const [filter, setFilter] = (0, import_react2.useState)(defaultFilter);
  const [labels, setLabels] = (0, import_react2.useState)(() => readLabels(window.localStorage));
  const [selected, setSelected] = (0, import_react2.useState)(/* @__PURE__ */ new Set());
  const [tab, setTab] = (0, import_react2.useState)("list");
  const [month, setMonth] = (0, import_react2.useState)(/* @__PURE__ */ new Date());
  const [editing, setEditing] = (0, import_react2.useState)(void 0);
  const [confirming, setConfirming] = (0, import_react2.useState)(null);
  const [history, setHistory] = (0, import_react2.useState)(null);
  const [historyLoading, setHistoryLoading] = (0, import_react2.useState)(false);
  const [busy, setBusy] = (0, import_react2.useState)(false);
  const [message, setMessage] = (0, import_react2.useState)("");
  const [error, setError] = (0, import_react2.useState)("");
  const [failures, setFailures] = (0, import_react2.useState)([]);
  const [group, setGroup] = (0, import_react2.useState)("");
  const [tagText, setTagText] = (0, import_react2.useState)("");
  const bodyRef = (0, import_react2.useRef)(null);
  const historyRequest = (0, import_react2.useRef)(0);
  (0, import_react2.useEffect)(() => {
    source.refresh();
  }, [source]);
  const initialLoading = catalog.phase === "loading" && tasks.length === 0;
  const initialError = catalog.phase === "error" && tasks.length === 0;
  const modalOpen = editing !== void 0 || confirming !== null;
  (0, import_react2.useEffect)(() => {
    const el = bodyRef.current;
    if (!el) return;
    if (modalOpen) el.setAttribute("inert", "");
    else el.removeAttribute("inert");
  }, [modalOpen]);
  const items = ws.items ?? [];
  const workspaceReady = ws.phase === "ready";
  const rows = (0, import_react2.useMemo)(() => describeTasks(tasks, labels, items, ss, workspaceReady), [tasks, labels, items, ss, workspaceReady]);
  const visible = (0, import_react2.useMemo)(() => filterRows(rows, filter), [rows, filter]);
  (0, import_react2.useEffect)(() => {
    const ids = new Set(visible.map((row) => row.task.id));
    setSelected((old) => {
      let changed = false;
      const nextSet = /* @__PURE__ */ new Set();
      for (const id of old) {
        if (ids.has(id)) nextSet.add(id);
        else changed = true;
      }
      return changed ? nextSet : old;
    });
  }, [visible]);
  const chosen = visible.filter((row) => selected.has(row.task.id));
  const chosenCount = chosen.length;
  const chosenTasks = chosen.map((row) => row.task);
  const pausable = chosenTasks.filter((task) => eligible(task, "pause"));
  const resumable = chosenTasks.filter((task) => eligible(task, "resume"));
  const deletable = chosenTasks.filter((task) => eligible(task, "delete"));
  const groups = uniq(rows.map((row) => row.group));
  const tags = uniq(rows.flatMap((row) => row.tags));
  const places = [];
  if (workspaceReady) {
    const seenPlaces = /* @__PURE__ */ new Set();
    for (const row of rows) {
      if (!row.workspaceId || seenPlaces.has(row.workspaceId) || !row.workspace && !row.workspaceMissing) continue;
      seenPlaces.add(row.workspaceId);
      places.push({ id: row.workspaceId, label: row.workspace || t("workspaceMissing") });
    }
  }
  const stats = {
    all: tasks.length,
    active: tasks.filter((task) => task.status === "active").length,
    paused: tasks.filter((task) => task.status === "paused").length,
    ended: tasks.filter((task) => task.status === "ended").length
  };
  const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
  const begin = new Date(monthStart.getFullYear(), monthStart.getMonth(), 1 - monthStart.getDay());
  const days = Array.from({ length: 42 }, (_, i) => new Date(begin.getFullYear(), begin.getMonth(), begin.getDate() + i));
  const weekdays = (0, import_react2.useMemo)(() => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(void 0, { weekday: "short" }).format(new Date(2026, 0, 4 + i))), []);
  const plan = (0, import_react2.useMemo)(() => monthPlan(tasks, month.getFullYear(), month.getMonth() + 1), [tasks, month]);
  const byId = new Map(rows.map((row) => [row.task.id, row]));
  const todayKey = localDayKey(/* @__PURE__ */ new Date());
  const limitedNames = plan.limited.map((id) => byId.get(id)?.task.title ?? id);
  const updateFilter = (patch) => {
    setFilter((old) => ({ ...old, ...patch }));
    setSelected(/* @__PURE__ */ new Set());
    setFailures([]);
  };
  const toggle = (id) => setSelected((old) => {
    const nextSet = new Set(old);
    if (nextSet.has(id)) nextSet.delete(id);
    else nextSet.add(id);
    return nextSet;
  });
  const openEditor = (task = null) => {
    setConfirming(null);
    setFailures([]);
    setEditing(task);
  };
  const requestDelete = (targets) => {
    if (!targets.length || busy) return;
    setEditing(void 0);
    setConfirming(targets);
  };
  const mutate = async (operation, successKey, params) => {
    setBusy(true);
    setError("");
    setMessage("");
    setFailures([]);
    try {
      await operation();
      await source.refresh();
      if (successKey) setMessage(t(successKey, params));
    } catch (e) {
      setError(t(errorKey(e?.message || String(e))));
      await source.refresh();
    } finally {
      setBusy(false);
    }
  };
  const act = (name, task) => mutate(async () => {
    if (name === "run") await api.run(task);
    else await api.edit({ id: task.id, action: "update", patch: { active: name === "resume" }, expectedUpdatedAt: task.updatedAt ?? null });
  }, name === "run" ? "runQueued" : name === "pause" ? "pauseDone" : "resumeDone");
  const executeBatch = async (action, targets) => {
    if (!targets.length || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    setFailures([]);
    try {
      const result = await batch(api, action, targets);
      await source.refresh();
      if (result.ok.length) setSelected((old) => {
        const nextSet = new Set(old);
        for (const id of result.ok) nextSet.delete(id);
        return nextSet;
      });
      if (result.failed.length) setFailures(result.failed);
      if (result.ok.length && !result.failed.length) {
        if (targets.length === 1) setMessage(t(action === "delete" ? "deleted" : action === "pause" ? "pauseDone" : "resumeDone"));
        else setMessage(t("batchDone", { n: result.ok.length }));
      } else if (result.failed.length && targets.length === 1) setError(t(errorKey(result.failed[0].code)));
      else if (result.failed.length) setMessage(t("batchPartial", { ok: result.ok.length, failed: result.failed.length }));
    } catch (e) {
      setError(t(errorKey(e?.message || String(e))));
      await source.refresh();
    } finally {
      setBusy(false);
      setConfirming(null);
    }
  };
  const saveLabels = (add) => {
    const ids = chosen.map((row) => row.task.id);
    if (!ids.length) return;
    try {
      const nextLabels = writeLabels(window.localStorage, ids, { group: add ? void 0 : group, tags: splitTags(tagText), add });
      setLabels(nextLabels);
      setMessage(t("labelSaved"));
      setError("");
    } catch {
      setError(t("error.unknown"));
    }
  };
  const save = async (request) => {
    setBusy(true);
    setError("");
    setMessage("");
    setFailures([]);
    try {
      await api.save(Boolean(editing), request);
      await source.refresh();
      setMessage(t("saved"));
      setEditing(void 0);
    } catch (e) {
      setError(t(errorKey(e?.message || String(e))));
      await source.refresh();
    } finally {
      setBusy(false);
    }
  };
  const open = (id) => {
    if (!api.open(id)) setError(t("sessionUnavailable"));
  };
  const loadHistory = async (task) => {
    setTab("history");
    const requestId = ++historyRequest.current;
    setError("");
    setMessage("");
    setFailures([]);
    setHistoryLoading(true);
    try {
      const page = await api.history(task.id);
      if (requestId === historyRequest.current) setHistory({ task, page });
    } catch (e) {
      if (requestId === historyRequest.current) setError(t(errorKey(e?.message || String(e))));
    } finally {
      if (requestId === historyRequest.current) setHistoryLoading(false);
    }
  };
  const loadMoreHistory = async () => {
    if (!history?.page.nextBefore || historyLoading) return;
    const requestId = ++historyRequest.current;
    setHistoryLoading(true);
    setError("");
    try {
      const page = await api.history(history.task.id, history.page.nextBefore);
      if (requestId === historyRequest.current) setHistory((old) => old && old.task.id === history.task.id ? { task: old.task, page: { ...page, records: [...old.page.records, ...page.records ?? []] } } : old);
    } catch (e) {
      if (requestId === historyRequest.current) setError(t(errorKey(e?.message || String(e))));
    } finally {
      if (requestId === historyRequest.current) setHistoryLoading(false);
    }
  };
  const tabIds = ["list", "calendar", "history"];
  const onTabKey = (event, index) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const nextTab = tabIds[(index + (event.key === "ArrowRight" ? 1 : -1) + tabIds.length) % tabIds.length];
    setTab(nextTab);
    document.getElementById("ah-tab-" + nextTab)?.focus();
  };
  const confirmTitle = confirming ? t(confirming.length === 1 ? "deleteTitle" : "deleteBatchTitle", { n: confirming.length }) : "";
  return /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-page" }, /* @__PURE__ */ import_react2.default.createElement("style", null, CSS), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-wrap", ref: bodyRef, "aria-hidden": modalOpen || void 0 }, /* @__PURE__ */ import_react2.default.createElement("header", { className: "ah-head" }, /* @__PURE__ */ import_react2.default.createElement("div", null, /* @__PURE__ */ import_react2.default.createElement("h1", { className: "ah-title", tabIndex: -1 }, t("title")), /* @__PURE__ */ import_react2.default.createElement("p", { className: "ah-sub" }, t("subtitle"))), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-actions" }, /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button ah-primary", disabled: busy, onClick: () => openEditor(null) }, "\uFF0B ", t("new")), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", disabled: catalog.refreshing || busy, onClick: () => source.refresh() }, catalog.refreshing ? t("refreshing") : t("refresh")))), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-statgrid" }, ["all", "active", "paused", "ended"].map((key) => /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-stat", key }, /* @__PURE__ */ import_react2.default.createElement("b", null, initialLoading || initialError ? "\u2014" : stats[key]), /* @__PURE__ */ import_react2.default.createElement("span", null, t(key))))), catalog.phase === "error" && tasks.length > 0 && /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-error ah-banner", role: "alert" }, /* @__PURE__ */ import_react2.default.createElement("span", null, t("refreshFailed", { reason: t(errorKey(catalog.error)) })), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", disabled: catalog.refreshing || busy, onClick: () => source.refresh() }, t("retry"))), message && /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-note", role: "status" }, message), error && /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-error", role: "alert" }, error), failures.length > 0 && /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-failures", role: "alert" }, /* @__PURE__ */ import_react2.default.createElement("strong", null, t("failureDetails")), /* @__PURE__ */ import_react2.default.createElement("ul", null, failures.map((failure, i) => /* @__PURE__ */ import_react2.default.createElement("li", { key: failure.id ?? i }, failure.title || failure.id, "\uFF1A", t(errorKey(failure.code)))))), initialLoading ? /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-empty", role: "status" }, t("loading")) : initialError ? /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-empty", role: "alert" }, t("loadFailed", { reason: t(errorKey(catalog.error)) }), /* @__PURE__ */ import_react2.default.createElement("div", null, /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", onClick: () => source.refresh() }, t("retry")))) : /* @__PURE__ */ import_react2.default.createElement(import_react2.default.Fragment, null, /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-tabs", role: "tablist", "aria-label": t("views") }, [["list", "list"], ["calendar", "calendar"], ["history", "history"]].map(([id, label], index) => /* @__PURE__ */ import_react2.default.createElement(
    "button",
    {
      key: id,
      id: "ah-tab-" + id,
      type: "button",
      role: "tab",
      "aria-selected": tab === id,
      "aria-controls": tab === id ? "ah-panel-" + id : void 0,
      tabIndex: tab === id ? 0 : -1,
      className: "ah-tab " + (tab === id ? "on" : ""),
      onClick: () => setTab(id),
      onKeyDown: (event) => onTabKey(event, index)
    },
    t(label)
  ))), tab === "list" && /* @__PURE__ */ import_react2.default.createElement("div", { role: "tabpanel", id: "ah-panel-list", "aria-labelledby": "ah-tab-list" }, /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-filters" }, /* @__PURE__ */ import_react2.default.createElement("input", { className: "ah-input ah-search", "aria-label": t("search"), value: filter.search, placeholder: t("search"), onChange: (e) => updateFilter({ search: e.target.value }) }), /* @__PURE__ */ import_react2.default.createElement("label", { className: "ah-filter" }, t("state"), /* @__PURE__ */ import_react2.default.createElement("select", { className: "ah-select", "aria-label": t("state"), value: filter.state, onChange: (e) => updateFilter({ state: e.target.value }) }, /* @__PURE__ */ import_react2.default.createElement("option", { value: "all" }, t("all")), /* @__PURE__ */ import_react2.default.createElement("option", { value: "active" }, t("active")), /* @__PURE__ */ import_react2.default.createElement("option", { value: "paused" }, t("paused")), /* @__PURE__ */ import_react2.default.createElement("option", { value: "ended" }, t("ended")))), /* @__PURE__ */ import_react2.default.createElement("label", { className: "ah-filter" }, t("workspace"), /* @__PURE__ */ import_react2.default.createElement("select", { className: "ah-select", "aria-label": t("workspace"), value: filter.workspace, onChange: (e) => updateFilter({ workspace: e.target.value }) }, /* @__PURE__ */ import_react2.default.createElement("option", { value: "" }, t("all")), /* @__PURE__ */ import_react2.default.createElement("option", { value: "-" }, t("ungrouped")), places.map((place) => /* @__PURE__ */ import_react2.default.createElement("option", { key: place.id, value: place.id }, place.label)))), /* @__PURE__ */ import_react2.default.createElement("label", { className: "ah-filter" }, t("group"), /* @__PURE__ */ import_react2.default.createElement("select", { className: "ah-select", "aria-label": t("group"), value: filter.group, onChange: (e) => updateFilter({ group: e.target.value }) }, /* @__PURE__ */ import_react2.default.createElement("option", { value: "" }, t("all")), /* @__PURE__ */ import_react2.default.createElement("option", { value: "-" }, t("ungrouped")), groups.filter(Boolean).map((x) => /* @__PURE__ */ import_react2.default.createElement("option", { key: x, value: x }, x)))), /* @__PURE__ */ import_react2.default.createElement("label", { className: "ah-filter" }, t("tag"), /* @__PURE__ */ import_react2.default.createElement("select", { className: "ah-select", "aria-label": t("tag"), value: filter.tag, onChange: (e) => updateFilter({ tag: e.target.value }) }, /* @__PURE__ */ import_react2.default.createElement("option", { value: "" }, t("all")), tags.map((x) => /* @__PURE__ */ import_react2.default.createElement("option", { key: x, value: x }, x))))), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-batch" }, /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", disabled: busy || visible.length === 0, onClick: () => setSelected(new Set(visible.map((row) => row.task.id))) }, t("selectVisible")), chosenCount > 0 && /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", disabled: busy, onClick: () => setSelected(/* @__PURE__ */ new Set()) }, t("clearSelection")), /* @__PURE__ */ import_react2.default.createElement("span", { className: "ah-note" }, t("selected", { n: chosenCount })), chosenCount > 0 && /* @__PURE__ */ import_react2.default.createElement(import_react2.default.Fragment, null, /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", disabled: busy || pausable.length === 0, onClick: () => executeBatch("pause", pausable) }, t("pauseCount", { n: pausable.length })), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", disabled: busy || resumable.length === 0, onClick: () => executeBatch("resume", resumable) }, t("resumeCount", { n: resumable.length })), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button ah-danger", disabled: busy || deletable.length === 0, onClick: () => requestDelete(deletable) }, t("deleteCount", { n: deletable.length })), /* @__PURE__ */ import_react2.default.createElement("input", { className: "ah-input", "aria-label": t("groupName"), value: group, placeholder: t("groupName"), disabled: busy, onChange: (e) => setGroup(e.target.value) }), /* @__PURE__ */ import_react2.default.createElement("input", { className: "ah-input", "aria-label": t("tags"), value: tagText, placeholder: t("tags"), disabled: busy, onChange: (e) => setTagText(e.target.value) }), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", disabled: busy, onClick: () => saveLabels(false) }, t("saveLabels")), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", disabled: busy, onClick: () => saveLabels(true) }, t("addLabels")))), /* @__PURE__ */ import_react2.default.createElement("ul", { className: "ah-list" }, visible.length === 0 ? /* @__PURE__ */ import_react2.default.createElement("li", { className: "ah-empty" }, tasks.length === 0 ? t("noTasks") : t("empty")) : visible.map((row) => /* @__PURE__ */ import_react2.default.createElement(
    Row,
    {
      key: row.task.id,
      row,
      checked: selected.has(row.task.id),
      busy,
      toggle,
      t,
      onEdit: () => openEditor(row.task),
      onRun: () => act("run", row.task),
      onPause: () => act("pause", row.task),
      onResume: () => act("resume", row.task),
      onDelete: () => requestDelete([row.task]),
      onHistory: () => loadHistory(row.task),
      onOpen: () => open(targetId(row.task))
    }
  )))), tab === "calendar" && /* @__PURE__ */ import_react2.default.createElement("div", { role: "tabpanel", id: "ah-panel-calendar", "aria-labelledby": "ah-tab-calendar" }, /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-actions", style: { marginBottom: 12 } }, /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", "aria-label": t("previousMonth"), onClick: () => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1)) }, "\u2039"), /* @__PURE__ */ import_react2.default.createElement("strong", null, month.toLocaleDateString(void 0, { year: "numeric", month: "long" })), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", "aria-label": t("nextMonth"), onClick: () => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1)) }, "\u203A")), limitedNames.length > 0 && /* @__PURE__ */ import_react2.default.createElement("p", { className: "ah-note" }, t("limitedTasks", { names: limitedNames.join("\u3001") })), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-calendar" }, weekdays.map((name, i) => /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-weekday", key: name + i }, name)), days.map((day) => {
    const key = localDayKey(day);
    const events = plan.days[key] ?? [];
    const inMonth = day.getMonth() === month.getMonth() && day.getFullYear() === month.getFullYear();
    return /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-day" + (inMonth ? "" : " other") + (key === todayKey ? " today" : ""), key, "aria-label": day.toLocaleDateString(void 0, { year: "numeric", month: "long", day: "numeric" }) + (key === todayKey ? " \xB7 " + t("today") : "") }, /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-daynum" }, day.toLocaleDateString(void 0, { weekday: "short", day: "numeric" })), events.map((event) => {
      const row = byId.get(event.id);
      const title = row?.task.title ?? event.id;
      return /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-event", key: event.id, title: row?.task.prompt, disabled: busy, onClick: () => {
        if (row) openEditor(row.task);
      } }, title, event.count > 1 ? " \xD7" + event.count : "");
    }));
  }))), tab === "history" && /* @__PURE__ */ import_react2.default.createElement("div", { role: "tabpanel", id: "ah-panel-history", "aria-labelledby": "ah-tab-history", className: "ah-detail" }, /* @__PURE__ */ import_react2.default.createElement("h2", null, t("history")), history ? /* @__PURE__ */ import_react2.default.createElement("div", null, /* @__PURE__ */ import_react2.default.createElement("strong", null, history.task.title), /* @__PURE__ */ import_react2.default.createElement("p", { className: "ah-note" }, t("historyCaptured")), history.page.records?.map((record, i) => /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-history-item", key: record.messageId || i }, /* @__PURE__ */ import_react2.default.createElement("div", null, showTime(Date.parse(record.deliveredAt), scheduleZone(history.task)), " \xB7 ", record.targetSessionId), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-note ah-history-prompt" }, record.prompt || t("legacyRecord")), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", disabled: busy, onClick: () => open(record.targetSessionId) }, t("open")))), !history.page.records?.length && /* @__PURE__ */ import_react2.default.createElement("p", null, t("noHistory")), history.page.nextBefore && /* @__PURE__ */ import_react2.default.createElement("div", null, /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", disabled: historyLoading || busy, onClick: loadMoreHistory }, historyLoading ? t("loading") : t("loadMore"))), history.page.earlierRecordsPruned && /* @__PURE__ */ import_react2.default.createElement("p", { className: "ah-note" }, t("historyPruned")), history.page.retention && /* @__PURE__ */ import_react2.default.createElement("p", { className: "ah-note" }, t("retention", { days: history.page.retention.days, records: history.page.retention.records }))) : /* @__PURE__ */ import_react2.default.createElement("p", null, historyLoading ? t("loading") : t("chooseHistory"))))), editing !== void 0 && /* @__PURE__ */ import_react2.default.createElement(Modal, { title: editing ? t("edit") : t("new"), busy, onClose: () => setEditing(void 0) }, error && /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-error", role: "alert" }, error), /* @__PURE__ */ import_react2.default.createElement(Editor, { key: editing?.id ?? "create", task: editing, workspaces: items, onSave: save, onCancel: () => setEditing(void 0), busy, t })), confirming !== null && /* @__PURE__ */ import_react2.default.createElement(Modal, { title: confirmTitle, busy, onClose: () => setConfirming(null) }, confirming.length === 1 ? /* @__PURE__ */ import_react2.default.createElement("p", null, t("deleteBody", { title: confirming[0].title })) : /* @__PURE__ */ import_react2.default.createElement(import_react2.default.Fragment, null, /* @__PURE__ */ import_react2.default.createElement("p", null, t("deleteBatchBody", { n: confirming.length })), /* @__PURE__ */ import_react2.default.createElement("ul", { className: "ah-confirm-list" }, confirming.map((task) => /* @__PURE__ */ import_react2.default.createElement("li", { key: task.id }, task.title)))), /* @__PURE__ */ import_react2.default.createElement("div", { className: "ah-actions" }, /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button", autoFocus: true, disabled: busy, onClick: () => setConfirming(null) }, t("cancel")), /* @__PURE__ */ import_react2.default.createElement("button", { type: "button", className: "ah-button ah-danger", disabled: busy, onClick: () => executeBatch("delete", confirming) }, busy ? t("deleting") : t("confirmDelete")))));
}
var i18n = {
  zh: {
    ...editorI18n.zh,
    title: "\u81EA\u52A8\u5316\u4EFB\u52A1\u4E2D\u5FC3",
    subtitle: "\u589E\u5F3A\u7BA1\u7406 DSH \u539F\u751F\u81EA\u52A8\u5316\u4EFB\u52A1\uFF0C\u5B98\u65B9\u5165\u53E3\u4ECD\u7136\u4FDD\u7559\uFF1B\u5206\u7C7B\u6807\u7B7E\u53EA\u4FDD\u5B58\u5728\u672C\u673A\u6D4F\u89C8\u5668\u3002",
    new: "\u65B0\u5EFA\u4EFB\u52A1",
    refresh: "\u5237\u65B0",
    refreshing: "\u5237\u65B0\u4E2D\u2026",
    retry: "\u91CD\u8BD5",
    loading: "\u6B63\u5728\u52A0\u8F7D\u2026",
    all: "\u5168\u90E8",
    active: "\u5DF2\u5F00\u542F",
    paused: "\u5DF2\u6682\u505C",
    ended: "\u5DF2\u7ED3\u675F",
    running: "\u6267\u884C\u4E2D",
    state: "\u72B6\u6001",
    list: "\u4EFB\u52A1\u5217\u8868",
    calendar: "\u6708\u5386",
    history: "\u6295\u9012\u8BB0\u5F55",
    views: "\u4EFB\u52A1\u89C6\u56FE",
    search: "\u641C\u7D22\u540D\u79F0\u3001\u6307\u4EE4\u6216\u4EFB\u52A1 ID",
    workspace: "\u5DE5\u4F5C\u533A",
    group: "\u5206\u7EC4",
    tag: "\u6807\u7B7E",
    ungrouped: "\u672A\u5206\u7EC4",
    workspaceMissing: "\u5DE5\u4F5C\u533A\u5DF2\u5220\u9664",
    selectVisible: "\u5168\u9009\u5F53\u524D\u7ED3\u679C",
    clearSelection: "\u6E05\u7A7A\u9009\u62E9",
    selected: "\u5DF2\u9009 {n} \u9879",
    groupName: "\u5206\u7EC4\u540D\u79F0",
    tags: "\u6807\u7B7E\uFF0C\u7528\u9017\u53F7\u5206\u9694",
    saveLabels: "\u4FDD\u5B58\u5206\u7C7B",
    addLabels: "\u8FFD\u52A0\u6807\u7B7E",
    labelSaved: "\u5206\u7C7B\u5DF2\u4FDD\u5B58",
    edit: "\u7F16\u8F91",
    pause: "\u6682\u505C",
    resume: "\u6062\u590D",
    delete: "\u5220\u9664",
    run: "\u7ACB\u5373\u6267\u884C",
    open: "\u6253\u5F00\u4F1A\u8BDD",
    pauseCount: "\u6682\u505C\uFF08{n}\uFF09",
    resumeCount: "\u6062\u590D\uFF08{n}\uFF09",
    deleteCount: "\u5220\u9664\uFF08{n}\uFF09",
    empty: "\u6CA1\u6709\u5339\u914D\u7684\u4EFB\u52A1",
    noTasks: "\u8FD8\u6CA1\u6709\u81EA\u52A8\u5316\u4EFB\u52A1\uFF0C\u53EF\u4EE5\u70B9\u51FB\u201C\u65B0\u5EFA\u4EFB\u52A1\u201D\u3002",
    loadFailed: "\u52A0\u8F7D\u4EFB\u52A1\u5931\u8D25\uFF1A{reason}",
    refreshFailed: "\u5237\u65B0\u5931\u8D25\uFF0C\u4EE5\u4E0B\u4E3A\u4E0A\u6B21\u8BFB\u53D6\u7ED3\u679C\uFF1A{reason}",
    nextAt: "\u4E0B\u6B21\uFF1A{time}",
    sessionUnavailable: "\u5173\u8054\u4F1A\u8BDD\u4E0D\u53EF\u7528",
    saved: "\u5DF2\u4FDD\u5B58",
    deleted: "\u5DF2\u5220\u9664",
    pauseDone: "\u5DF2\u6682\u505C",
    resumeDone: "\u5DF2\u6062\u590D",
    runQueued: "\u5DF2\u63D0\u4EA4\u7ACB\u5373\u6267\u884C",
    batchDone: "\u5DF2\u5904\u7406 {n} \u4E2A\u4EFB\u52A1",
    batchPartial: "\u90E8\u5206\u5B8C\u6210\uFF1A{ok} \u9879\u6210\u529F\uFF0C{failed} \u9879\u5931\u8D25\u3002",
    failureDetails: "\u4EE5\u4E0B\u64CD\u4F5C\u672A\u5B8C\u6210\uFF1A",
    deleteTitle: "\u5220\u9664\u8FD9\u4E2A\u4EFB\u52A1\uFF1F",
    deleteBatchTitle: "\u5220\u9664\u9009\u4E2D\u7684 {n} \u4E2A\u4EFB\u52A1\uFF1F",
    deleteBody: "\u201C{title}\u201D\u53CA\u5176\u5DF2\u4FDD\u5B58\u7684\u6295\u9012\u8BB0\u5F55\u5C06\u88AB\u5220\u9664\u3002\u5173\u8054\u4F1A\u8BDD\u4F1A\u4FDD\u7559\uFF0C\u5220\u9664\u65E0\u6CD5\u64A4\u9500\u3002",
    deleteBatchBody: "\u4EE5\u4E0B {n} \u4E2A\u4EFB\u52A1\u53CA\u5176\u5DF2\u4FDD\u5B58\u7684\u6295\u9012\u8BB0\u5F55\u5C06\u88AB\u5220\u9664\u3002\u5173\u8054\u4F1A\u8BDD\u4F1A\u4FDD\u7559\uFF0C\u5220\u9664\u65E0\u6CD5\u64A4\u9500\u3002",
    cancel: "\u53D6\u6D88",
    confirmDelete: "\u786E\u8BA4\u5220\u9664",
    deleting: "\u6B63\u5728\u5220\u9664\u2026",
    previousMonth: "\u4E0A\u4E2A\u6708",
    nextMonth: "\u4E0B\u4E2A\u6708",
    today: "\u4ECA\u5929",
    limitedTasks: "\u4EE5\u4E0B\u590D\u6742\u89C4\u5219\u4EC5\u663E\u793A\u4E0B\u6B21\u6295\u9012\uFF0C\u6708\u5386\u4E0D\u662F\u5B8C\u6574\u9884\u6D4B\uFF1A{names}",
    legacyRecord: "\u65E7\u8BB0\u5F55\u6CA1\u6709\u4FDD\u5B58\u6307\u4EE4",
    noHistory: "\u6CA1\u6709\u5DF2\u4FDD\u5B58\u7684\u6295\u9012\u8BB0\u5F55",
    chooseHistory: "\u5728\u4EFB\u52A1\u884C\u70B9\u51FB\u201C\u6295\u9012\u8BB0\u5F55\u201D\u67E5\u770B",
    historyCaptured: "\u6295\u9012\u8BB0\u5F55\u786E\u8BA4\u6307\u4EE4\u5DF2\u8FDB\u5165\u4F1A\u8BDD\uFF0C\u4E0D\u4EE3\u8868\u4EFB\u52A1\u6267\u884C\u6210\u529F\u3002",
    loadMore: "\u52A0\u8F7D\u66F4\u591A",
    historyPruned: "\u66F4\u65E9\u7684\u8BB0\u5F55\u5DF2\u6309\u4FDD\u7559\u89C4\u5219\u6E05\u7406\u3002",
    retention: "\u6BCF\u6761\u4EFB\u52A1\u4FDD\u7559\u6700\u8FD1 {records} \u6761\u3001{days} \u5929\u5185\u7684\u6295\u9012\u8BB0\u5F55\u3002",
    "error.conflict": "\u4EFB\u52A1\u5DF2\u88AB\u66F4\u65B0\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5\u3002",
    "error.missing": "\u4EFB\u52A1\u5DF2\u4E0D\u5B58\u5728\uFF0C\u8BF7\u5237\u65B0\u5217\u8868\u3002",
    "error.pending": "\u4EFB\u52A1\u6B63\u5728\u6267\u884C\u6216\u5C1A\u672A\u5230\u4E0B\u4E00\u6B21\u53EF\u6295\u9012\u65F6\u95F4\u3002",
    "error.archived": "\u5173\u8054\u4F1A\u8BDD\u5DF2\u5F52\u6863\uFF0C\u65E0\u6CD5\u6295\u9012\u6216\u6253\u5F00\u3002",
    "error.workspaceMissing": "\u76EE\u6807\u5DE5\u4F5C\u533A\u5DF2\u88AB\u5220\u9664\uFF0C\u65E0\u6CD5\u6295\u9012\uFF1B\u8BF7\u4E3A\u4EFB\u52A1\u91CD\u65B0\u9009\u62E9\u5DE5\u4F5C\u533A\u3002",
    "error.notFuture": "\u8FD0\u884C\u65F6\u95F4\u5FC5\u987B\u5728\u672A\u6765\u3002",
    "error.invalidZone": "\u65F6\u533A\u65E0\u6548\uFF0C\u8BF7\u586B\u5199\u5982 Asia/Shanghai \u6216 UTC\u3002",
    "error.invalidRule": "\u5B9A\u65F6\u89C4\u5219\u65E0\u6548\u6216\u8FC7\u4E8E\u9891\u7E41\uFF0C\u8BF7\u68C0\u67E5\u8F93\u5165\u3002",
    "error.invalidPrompt": "\u4EFB\u52A1\u540D\u79F0\u6216\u6307\u4EE4\u65E0\u6548\u3002",
    "error.ineligible": "\u4EFB\u52A1\u6B63\u5728\u6267\u884C\u6216\u5F53\u524D\u72B6\u6001\u4E0D\u652F\u6301\u6B64\u64CD\u4F5C\u3002",
    "error.unconfirmed": "\u65E0\u6CD5\u786E\u8BA4\u64CD\u4F5C\u7ED3\u679C\uFF0C\u8BF7\u5237\u65B0\u540E\u6838\u5BF9\u3002",
    "error.unknown": "\u64CD\u4F5C\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u3002"
  },
  en: {
    ...editorI18n.en,
    title: "Automation hub",
    subtitle: "Enhance native DSH tasks; the official entry remains available. Labels stay in this browser.",
    new: "New task",
    refresh: "Refresh",
    refreshing: "Refreshing\u2026",
    retry: "Retry",
    loading: "Loading\u2026",
    all: "All",
    active: "Active",
    paused: "Paused",
    ended: "Ended",
    running: "Running",
    state: "State",
    list: "Tasks",
    calendar: "Calendar",
    history: "Deliveries",
    views: "Task views",
    search: "Search title, instruction or task ID",
    workspace: "Workspace",
    group: "Group",
    tag: "Tag",
    ungrouped: "Ungrouped",
    workspaceMissing: "Deleted workspace",
    selectVisible: "Select visible",
    clearSelection: "Clear selection",
    selected: "{n} selected",
    groupName: "Group name",
    tags: "Tags, comma separated",
    saveLabels: "Save labels",
    addLabels: "Add tags",
    labelSaved: "Labels saved",
    edit: "Edit",
    pause: "Pause",
    resume: "Resume",
    delete: "Delete",
    run: "Run now",
    open: "Open session",
    pauseCount: "Pause ({n})",
    resumeCount: "Resume ({n})",
    deleteCount: "Delete ({n})",
    empty: "No matching tasks",
    noTasks: "No automation tasks yet. Use New task to create one.",
    loadFailed: "Could not load tasks: {reason}",
    refreshFailed: "Refresh failed; showing the last loaded tasks: {reason}",
    nextAt: "Next: {time}",
    sessionUnavailable: "Linked session unavailable",
    saved: "Saved",
    deleted: "Deleted",
    pauseDone: "Paused",
    resumeDone: "Resumed",
    runQueued: "Run queued",
    batchDone: "Processed {n} tasks",
    batchPartial: "Partially completed: {ok} succeeded, {failed} failed.",
    failureDetails: "These operations did not complete:",
    deleteTitle: "Delete this task?",
    deleteBatchTitle: "Delete {n} selected tasks?",
    deleteBody: "\u201C{title}\u201D and its saved delivery receipts will be deleted. Linked sessions remain. This cannot be undone.",
    deleteBatchBody: "These {n} tasks and their saved delivery receipts will be deleted. Linked sessions remain. This cannot be undone.",
    cancel: "Cancel",
    confirmDelete: "Delete",
    deleting: "Deleting\u2026",
    previousMonth: "Previous month",
    nextMonth: "Next month",
    today: "Today",
    limitedTasks: "Only the next delivery is shown for these complex rules; the calendar is not a complete projection: {names}",
    legacyRecord: "Legacy record has no saved instruction",
    noHistory: "No saved delivery receipts",
    chooseHistory: "Choose Deliveries on a task row",
    historyCaptured: "Receipts confirm inbox delivery, not successful completion.",
    loadMore: "Load more",
    historyPruned: "Earlier records were removed by the retention policy.",
    retention: "Each task keeps up to {records} receipts from the last {days} days.",
    "error.conflict": "The task changed. Refresh and try again.",
    "error.missing": "The task no longer exists. Refresh the list.",
    "error.pending": "The task is running or not yet eligible for another delivery.",
    "error.archived": "The linked session is archived and cannot receive or open.",
    "error.workspaceMissing": "The destination workspace was deleted. Choose another workspace for this task.",
    "error.notFuture": "The run time must be in the future.",
    "error.invalidZone": "Invalid time zone. Use a name such as Asia/Shanghai or UTC.",
    "error.invalidRule": "The schedule is invalid or too frequent. Check the fields.",
    "error.invalidPrompt": "The task name or instructions are invalid.",
    "error.ineligible": "The task is running or its state does not allow this action.",
    "error.unconfirmed": "The outcome could not be confirmed. Refresh and check before retrying.",
    "error.unknown": "The action failed. Try again later."
  }
};
var inject = ["slots", "locale", "remote", "remote:schedule", "sessions", "workspaces", "uiWorkspace"];
function apply(ctx) {
  ctx.effect(() => ctx.locale.register("automation.hub", i18n), "automation-hub dictionaries");
  const t = ctx.locale.bind("automation.hub");
  const api = createApi(ctx);
  const source = createCatalogSource(() => api.catalog());
  ctx.effect(() => api.subscribe(() => {
    source.refresh();
  }), "automation-hub schedule updates");
  ctx.effect(() => ctx.slots.inject("main", () => ctx.slots.register({ name: "main", key: "automation-hub", locale: "automation.hub", inject: () => ({ source, api, t, sessions: ctx.sessions.list, workspaces: ctx.workspaces.list }) }, Hub)), "automation-hub main panel");
  ctx.effect(() => ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({ name: "sidebar.panellist", id: "automation-hub", order: 11, label: () => t("title") }, HubIcon)), "automation-hub sidebar entry");
  source.refresh();
}
return module.exports;}});
