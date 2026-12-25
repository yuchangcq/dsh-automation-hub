import React from "react";
import { buildRequest, createDraft, frequencies, units } from "./form.js";

export const editorI18n = {
  zh: {
    "edit.title": "任务名称",
    "edit.titleHint": "例如：整理本周项目进度",
    "edit.prompt": "任务指令",
    "edit.promptHint": "说明要做什么、使用哪些资料，以及希望得到的结果。",
    "edit.kind": "执行频率",
    "edit.at": "仅一次",
    "edit.daily": "每天",
    "edit.weekly": "每周",
    "edit.every": "固定间隔",
    "edit.cron": "Cron",
    "edit.rrule": "RRULE",
    "edit.when": "执行时间",
    "edit.zone": "时区",
    "edit.zoneHint": "例如 Asia/Shanghai 或 UTC",
    "edit.weekdays": "执行日（可多选）",
    "edit.day1": "周一",
    "edit.day2": "周二",
    "edit.day3": "周三",
    "edit.day4": "周四",
    "edit.day5": "周五",
    "edit.day6": "周六",
    "edit.day7": "周日",
    "edit.interval": "间隔",
    "edit.unit": "单位",
    "edit.days": "天",
    "edit.hours": "小时",
    "edit.minutes": "分钟",
    "edit.seconds": "秒",
    "edit.intervalHint": "最短间隔为 60 秒。更改间隔后从保存时重新计时。",
    "edit.expression": "Cron 表达式",
    "edit.cronHint": "分 时 日 月 星期。例如 0 9 * * 1-5 表示周一至周五 09:00。",
    "edit.rule": "RRULE 规则",
    "edit.ruleHint": "第一行 DTSTART 指定时区和开始时间，第二行 RRULE 指定重复方式。",
    "edit.workspace": "工作区",
    "edit.workspaceMissing": "工作区已删除",
    "edit.default": "使用 DSH 默认目录",
    "edit.target": "投递方式",
    "edit.new_once": "首次新建，之后复用会话",
    "edit.new": "每次新建会话",
    "edit.session": "原有关联会话",
    "edit.keep": "保留原工作区与会话设置",
    "edit.cancel": "取消",
    "edit.create": "创建任务",
    "edit.save": "保存修改",
    "edit.saving": "保存中…",
    "edit.invalidTitle": "请输入 1 至 120 个字符的任务名称。",
    "edit.invalidPrompt": "请填写要执行的任务指令。",
    "edit.invalidKind": "请选择执行频率。",
    "edit.invalidAt": "请选择有效的未来日期和时间。",
    "edit.invalidTime": "请选择有效的执行时间。",
    "edit.invalidZone": "请填写有效的时区，例如 Asia/Shanghai 或 UTC。",
    "edit.invalidWeekdays": "请至少选择一个执行日。",
    "edit.invalidInterval": "请输入正整数，间隔至少为 60 秒。",
    "edit.invalidCron": "请检查 Cron 的五个字段，仅支持数字、*、-、/ 和逗号。",
    "edit.invalidRule": "请检查两行规则，例如 DTSTART:20300101T090000Z 和 RRULE:FREQ=DAILY。",
    "edit.invalidTarget": "请选择会话投递方式。",
    "edit.unchanged": "尚未修改任务。",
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
    "edit.saving": "Saving…",
    "edit.invalidTitle": "Enter a task name of 1–120 characters.",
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
    "edit.unchanged": "No changes to save.",
  },
};

export function Editor({ task, workspaces, onSave, onCancel, busy, t }) {
  // Keep the revision the user actually read, even if the catalog refreshes underneath.
  const [original] = React.useState(() => task);
  const [draft, setDraft] = React.useState(() => createDraft(original));
  const [issue, setIssue] = React.useState(null);
  const zoneList = React.useId();
  const errorId = React.useId();
  const zoneOptions = React.useMemo(() => ["UTC", ...(Intl.supportedValuesOf?.("timeZone") ?? [])]
    .map(name => <option key={name} value={name} />), []);
  function update(key, value) {
    setIssue(null);
    setDraft(prev => ({ ...prev, [key]: value }));
  }
  function bind(name) {
    return {
      name, value: draft[name], disabled: busy,
      "aria-invalid": issue?.field === name,
      "aria-describedby": issue?.field === name ? errorId : undefined,
      onChange: event => update(name, event.target.value),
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
  const selectedWorkspace = draft.workspaceId ? workspaces.find(w => w.workspaceId === draft.workspaceId) : undefined;
  const workspaceLabel = w => w.title && w.title !== w.path ? `${w.title} · ${w.path}` : (w.title || w.path || w.workspaceId);
  const zone = (
    <label className="ah-field">{t("edit.zone")}
      <input {...bind("timeZone")} placeholder={t("edit.zoneHint")} list={zoneList} spellCheck={false} />
      <datalist id={zoneList}>{zoneOptions}</datalist>
    </label>
  );
  return (
    <form className="ah-editor" onSubmit={submit} noValidate aria-busy={busy}>
      <label className="ah-field">{t("edit.title")}
        <input {...bind("title")} required placeholder={t("edit.titleHint")} autoFocus />
      </label>
      <label className="ah-field">{t("edit.prompt")}
        <textarea {...bind("prompt")} rows={5} required placeholder={t("edit.promptHint")} />
      </label>
      <div className="ah-pair">
        <label className="ah-field">{t("edit.kind")}
          <select {...bind("kind")}>
            {frequencies.map(key => <option key={key} value={key}>{t(`edit.${key}`)}</option>)}
          </select>
        </label>
        {kind === "at" && <label className="ah-field">{t("edit.when")} ({draft.localZone})
          <input {...bind("at")} type="datetime-local" step={draft.at.includes(".") ? 0.001 : 1} />
        </label>}
        {["daily", "weekly", "cron"].includes(kind) && zone}
      </div>
      {(kind === "daily" || kind === "weekly") && <div className="ah-pair">
        <label className="ah-field">{t("edit.when")}
          <input {...bind("time")} type="time" step={draft.time.includes(".") ? 0.001 : 1} />
        </label>
        {kind === "weekly" && <div className="ah-field" role="group" aria-label={t("edit.weekdays")}>
          <span>{t("edit.weekdays")}</span>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
            {[1, 2, 3, 4, 5, 6, 7].map(day => {
              const selected = draft.weekdays.includes(day);
              return <button key={day} type="button" name={day === 1 ? "weekdays" : undefined}
                style={{ paddingInline: 6 }} disabled={busy} aria-pressed={selected}
                className={selected ? "ah-primary" : undefined}
                onClick={() => update("weekdays", selected ? draft.weekdays.filter(d => d !== day) : [...draft.weekdays, day])}>
                {t(`edit.day${day}`)}
              </button>;
            })}
          </div>
        </div>}
      </div>}
      {kind === "every" && <>
        <div className="ah-pair">
          <label className="ah-field">{t("edit.interval")}
            <input {...bind("interval")} type="number" min="1" step="1" />
          </label>
          <label className="ah-field">{t("edit.unit")}
            <select {...bind("unit")}>
              {Object.keys(units).map(key => <option key={key} value={key}>{t(`edit.${key}`)}</option>)}
            </select>
          </label>
        </div>
        <div className="ah-note">{t("edit.intervalHint")}</div>
      </>}
      {kind === "cron" && <label className="ah-field">{t("edit.expression")}
        <input {...bind("expression")} spellCheck={false} />
        <span className="ah-note">{t("edit.cronHint")}</span>
      </label>}
      {kind === "rrule" && <label className="ah-field">{t("edit.rule")}
        <textarea {...bind("rrule")} rows={3} spellCheck={false} />
        <span className="ah-note">{t("edit.ruleHint")}</span>
      </label>}
      {original ? <div className="ah-note" style={{ overflowWrap: "anywhere" }}>
        {t("edit.keep")} · {t(`edit.${draft.target}`)}
        {selectedWorkspace ? ` · ${workspaceLabel(selectedWorkspace)}` : draft.workspaceId ? ` · ${t("edit.workspaceMissing")}` : draft.cwd ? ` · ${draft.cwd}` : ""}
      </div> : <div className="ah-pair">
        <label className="ah-field">{t("edit.workspace")}
          <select {...bind("workspaceId")} title={selectedWorkspace ? workspaceLabel(selectedWorkspace) : draft.workspaceId ? t("edit.workspaceMissing") : t("edit.default")}>
            <option value="">{t("edit.default")}</option>
            {workspaces.map(w => <option key={w.workspaceId} value={w.workspaceId}>{workspaceLabel(w)}</option>)}
            {draft.workspaceId && !selectedWorkspace && <option value={draft.workspaceId}>{t("edit.workspaceMissing")}</option>}
          </select>
        </label>
        <label className="ah-field">{t("edit.target")}
          <select {...bind("target")}>
            <option value="new_once">{t("edit.new_once")}</option>
            <option value="new">{t("edit.new")}</option>
          </select>
        </label>
      </div>}
      {issue && <div role="alert" className="ah-error" id={errorId}>{t(issue.error)}</div>}
      <div className="ah-actions">
        <button type="button" disabled={busy} onClick={() => onCancel()}>{t("edit.cancel")}</button>
        <button type="submit" disabled={busy} className="ah-primary">
          {busy ? t("edit.saving") : original ? t("edit.save") : t("edit.create")}
        </button>
      </div>
    </form>
  );
}
