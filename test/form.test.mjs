import { test } from "node:test";
import assert from "node:assert/strict";
import { buildRequest, createDraft } from "../src/form.js";

const now = Date.parse("2027-01-01T00:00:00Z");
const initial = { ...createDraft(null, now), title: "整理进度", prompt: "汇总进度\n  • 标出阻塞项", timeZone: "Asia/Shanghai" };
const original = {
  id: "scheduled-1", title: initial.title, prompt: initial.prompt, kind: "daily",
  time: "18:00:36.157", timeZone: "Asia/Shanghai", updatedAt: "2026-11-01T02:23:22.546Z",
  scheduledAt: "2026-11-01T02:23:22.546Z", status: "paused",
  target: { kind: "new_once", sessionId: "reserved", create: { cwd: "D:/原项目", agentPreset: "creator" } },
};
const create = overrides => buildRequest({ ...initial, ...overrides }, null, now);
const edit = (task, overrides) => buildRequest({ ...createDraft(task, now), ...overrides }, task, now);

test("create sends a single typed selector, trims outer whitespace, preserves multiline instructions", () => {
  assert.deepEqual(create({ title: ` ${initial.title} `, prompt: `\n${initial.prompt}  ` }).request, {
    title: initial.title, prompt: initial.prompt,
    timing: { kind: "daily", daily: { time: "09:00:00", time_zone: "Asia/Shanghai" } },
    target: { kind: "new_once" },
  });
  const workspaceId = "ws-某个 工作区";
  for (const kind of ["new", "new_once"]) {
    assert.deepEqual(create({ target: kind, workspaceId }).request.target, { kind, create: { workspaceId } });
    // A chosen Workspace is sent by id alone; a stale directory must neither accompany nor replace it.
    assert.deepEqual(create({ target: kind, workspaceId, cwd: "D:/旧目录" }).request.target, { kind, create: { workspaceId } });
  }
  // DSH 0.4 reads cwd as a directory for a Session that belongs to no Workspace, never as a Workspace lookup.
  assert.deepEqual(create({ target: "new", cwd: "D:/不属于工作区的目录" }).request.target, { kind: "new", create: { cwd: "D:/不属于工作区的目录" } });
  assert.deepEqual(create({ workspaceId: "" }).request.target, { kind: "new_once" });
  assert.equal(create({ target: "session" }).error, "edit.invalidTarget");
});

test("drafts read workspace ids by value, retain legacy cwd for display, and edits never rewrite destinations", () => {
  const current = { ...original, target: { kind: "new_once", sessionId: "reserved", create: { workspaceId: "ws-1", agentPreset: "creator" } } };
  assert.equal(createDraft(current, now).workspaceId, "ws-1");
  assert.equal(createDraft(current, now).cwd, "");
  assert.equal(createDraft(original, now).workspaceId, "");
  assert.equal(createDraft(original, now).cwd, "D:/原项目");
  const request = edit(current, { title: "更新标题", workspaceId: "ws-2", cwd: "D:/another", target: "new" }).request;
  assert.deepEqual(request, { id: current.id, action: "update", expectedUpdatedAt: current.updatedAt, patch: { title: "更新标题" } });
  assert.equal("target" in request, false);
});

test("one-time local date becomes a future UTC instant without calendar rollover", () => {
  const at = "2028-02-29T15:31";
  assert.deepEqual(create({ kind: "at", at }).request.timing, { kind: "at", at: new Date(at).toISOString() });
  const withMillis = at + ":12.2";
  assert.equal(create({ kind: "at", at: withMillis }).request.timing.at, new Date(withMillis).toISOString());
  const originalAt = { ...original, kind: "at", scheduledAt: new Date(withMillis).toISOString() };
  assert.equal(edit(originalAt, { at: withMillis + "00" }).error, "edit.unchanged");
  for (const bad of ["", "2025-01-15T00:00", "2027-02-29T00:00", "not a date"]) {
    assert.equal(create({ kind: "at", at: bad }).error, "edit.invalidAt");
  }
});

test("weekly uses ISO weekdays, keeps milliseconds and rejects invalid inputs", () => {
  const weekly = { kind: "weekly", weekdays: [7, 2, 3], time: "12:03:12.012" };
  assert.deepEqual(create(weekly).request.timing, { kind: "weekly", weekly: { time: weekly.time, time_zone: "Asia/Shanghai", weekdays: [2, 3, 7] } });
  assert.deepEqual(weekly.weekdays, [7, 2, 3]);
  for (const weekdays of [[], [0], [8], [4, 4]]) assert.equal(create({ ...weekly, weekdays }).error, "edit.invalidWeekdays");
  assert.equal(create({ time: "24:00" }).error, "edit.invalidTime");
  assert.equal(create({ timeZone: "Not/AZone" }).error, "edit.invalidZone");
});

test("interval units map to integer seconds with a 60s minimum", () => {
  for (const [unit, interval, seconds] of [["seconds", "61", 61], ["minutes", "1", 60], ["hours", "2", 7200], ["days", "3", 259200]]) {
    assert.deepEqual(create({ kind: "every", interval, unit }).request.timing, { kind: "every", every_seconds: seconds });
  }
  for (const interval of ["0", "59", "1.2", "1e5", "9007199254740992"]) {
    assert.equal(create({ kind: "every", interval, unit: "seconds" }).error, "edit.invalidInterval");
  }
});

test("Cron and RRULE remain distinct, with common format errors rejected locally", () => {
  const cron = { kind: "cron", expression: "*/10  9-17 * 1,4 1-5" };
  assert.deepEqual(create(cron).request.timing, { kind: "cron", cron: { expression: "*/10 9-17 * 1,4 1-5", time_zone: "Asia/Shanghai" } });
  for (const expression of ["1 *", "60 9 * * *", "*/0 * * * *", "0/3 * * * *", "0 9 * * MON"]) {
    assert.equal(create({ ...cron, expression }).error, "edit.invalidCron");
  }
  for (const start of ["DTSTART:20300101T120000Z", "DTSTART;TZID=Asia/Shanghai:20280101T090000"]) {
    const rrule = start + "\nRRULE:FREQ=DAILY;COUNT=30";
    assert.deepEqual(create({ kind: "rrule", rrule }).request.timing, { kind: "rrule", rrule });
  }
  for (const rrule of ["RRULE:FREQ=DAILY", "DTSTART:20300101T120000\nRRULE:FREQ=DAILY", "DTSTART:20300231T120000Z\nRRULE:FREQ=DAILY"]) {
    assert.equal(create({ kind: "rrule", rrule }).error, "edit.invalidRule");
  }
});

test("content-only edits never reset timing, delivery destination, reserved session, or status", () => {
  for (const selector of [
    { kind: "after", afterSeconds: 300 }, { kind: "at" }, { kind: "every", everySeconds: 62 },
    { kind: "daily" }, { kind: "weekly", weekdays: [1, 5] },
    { kind: "cron", expression: "0 8 * * 5", timeZone: "US/Pacific" },
    { kind: "rrule", rrule: "DTSTART:20240101T090000Z\nRRULE:FREQ=DAILY;COUNT=1" },
  ]) {
    const task = { ...original, ...selector };
    assert.deepEqual(edit(task, { title: "更新标题", cwd: "D:/another", target: "new" }).request, {
      id: task.id, action: "update", expectedUpdatedAt: task.updatedAt, patch: { title: "更新标题" },
    });
    assert.equal(edit(task, {}).error, "edit.unchanged");
  }
});

test("time changes patch only the chosen selector; missing legacy revisions use null", () => {
  const task = { ...original, updatedAt: undefined, target: { kind: "session", sessionId: "existing" } };
  const prompt = "任务指令\n" + "• 长文本\n".repeat(1500) + "结束";
  assert.deepEqual(edit(task, { kind: "weekly", weekdays: [7], prompt }).request, {
    id: task.id, action: "update", expectedUpdatedAt: null,
    patch: { prompt, timing: { kind: "weekly", weekly: { time: task.time, time_zone: task.timeZone, weekdays: [7] } } },
  });
  assert.equal(edit({ ...task, kind: "every", everySeconds: 3600 }, { interval: "60", unit: "minutes" }).error, "edit.unchanged");
});

test("required text and the native title limit are enforced without truncation", () => {
  for (const title of ["  ", "a".repeat(121)]) assert.equal(create({ title }).error, "edit.invalidTitle");
  assert.equal(create({ title: "a".repeat(120) }).request.title.length, 120);
  assert.equal(create({ prompt: "\n" }).error, "edit.invalidPrompt");
});
