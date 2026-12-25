// Client-owned labels are derived metadata; native task records remain authoritative.
export const storageKey = 'local.automationHub.labels.v1'
export const defaultFilter = { search: '', state: 'all', group: '', tag: '', workspace: '' }
export const targetId = task => task.target.kind === 'new' ? task.lastDelivery?.targetSessionId : task.target.sessionId
export const next = task => Math.max(Date.parse(task.scheduledAt), Date.parse(task.deliveryFloorEndsAt) || 0)
export const uniq = values => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b))
export const splitTags = text => uniq(String(text ?? '').split(/[,，、]/).map(v => v.trim()))
export function readLabels(store) {
  try {
    const entries = JSON.parse(store.getItem(storageKey) ?? '[]')
    if (!Array.isArray(entries) || entries.some(row => !Array.isArray(row) || typeof row[0] !== 'string' || typeof row[1]?.group !== 'string' || !Array.isArray(row[1].tags) || row[1].tags.some(v => typeof v !== 'string'))) throw Error('metadata')
    return new Map(entries)
  } catch { return new Map() }
}
export function writeLabels(store, ids, { group, tags, add = false }) {
  const data = readLabels(store)
  for (const id of ids) {
    const old = data.get(id) ?? {group: '', tags: []}
    const item = {group: group === undefined ? old.group : group.trim(), tags: add ? uniq([...old.tags, ...tags]) : uniq(tags)}
    if (item.tags.length || item.group) data.set(id, item); else data.delete(id)
  }
  store.setItem(storageKey, JSON.stringify([...data])); return data
}
export function describeTasks(tasks, labels, workspaces, sessions, workspaceReady = true) {
  const byId = new Map(workspaces.map(w => [w.workspaceId, w]))
  const bySession = new Map(workspaces.flatMap(w => (w.sessionIds ?? []).map(id => [id, w.workspaceId])))
  const order = {active: 0, paused: 1, ended: 2}
  return tasks.map(task => {
    const sid = targetId(task)
    let workspaceId = ''
    let path = ''
    if (task.target.kind === 'session') {
      workspaceId = bySession.get(sid) || ''
      path = byId.get(workspaceId)?.path || sessions?.byId?.[sid]?.cwd || ''
    } else {
      const create = task.target.create ?? {}
      if (create.workspaceId) {
        workspaceId = create.workspaceId
        path = byId.get(workspaceId)?.path || ''
      } else if (create.cwd) {
        // A directory destination belongs to no Workspace; never infer one from a matching path.
        path = create.cwd
      }
    }
    const workspace = byId.get(workspaceId)
    const {group, tags} = labels.get(task.id) ?? {group: '', tags: []}
    return {
      task, group, tags, workspaceId, path: path || '',
      workspace: workspace ? workspace.title || workspace.path || workspaceId : '',
      workspaceMissing: Boolean(workspaceReady && workspaceId && !workspace),
    }
  }).sort((a,b) => order[a.task.status] - order[b.task.status] || next(a.task) - next(b.task))
}
export function filterRows(rows, { search, state, group, tag, workspace }) {
  const q = search.trim().toLocaleLowerCase()
  return rows.filter(row => (state === 'all' || state === row.task.status) && (!group || (group === '-' ? !row.group : row.group === group)) && (!tag || row.tags.includes(tag)) && (!workspace || (workspace === '-' ? !row.workspaceId : row.workspaceId === workspace)) && (!q || [row.task.title, row.task.prompt, row.task.id, targetId(row.task), row.group, ...row.tags, row.workspace, row.path].some(value => String(value ?? '').toLocaleLowerCase().includes(q))))
}
export function eligible(task, action) {
  if (task.executionActive) return false
  return action === 'delete' || (action === 'pause' && task.status === 'active') || (action === 'resume' && task.status === 'paused')
}
export async function unwrap(promise) {
  let result; try { result = await promise } catch { throw Error('unconfirmed') }
  if (!result?.ok) throw Error(result?.error?.details?.code || result?.error?.code || 'unconfirmed')
  if (result.value?.code) throw Error(result.value.code)
  return result.value
}
export function createApi(ctx) {
  const service = ctx.remote.schedule
  return {
    catalog: () => unwrap(service.catalog()),
    history: (id, before) => unwrap(service.history({id, limit: 20, ...(before ? {before} : {})})),
    save: (editing, request) => unwrap(editing ? service.edit(request) : service.create(request)),
    edit: request => unwrap(service.edit(request)),
    run: async task => {
      const current = await unwrap(service.view({id: task.id}))
      if (current.updatedAt !== task.updatedAt || current.prompt !== task.prompt || current.title !== task.title) throw Error('schedule_conflict')
      if (current.executionActive || (current.deliveryFloorEndsAt && Date.parse(current.deliveryFloorEndsAt) > Date.now())) throw Error('schedule_execution_pending')
      return unwrap(service.run({id: task.id}))
    },
    open: id => {
      const sessions = ctx.sessions.list.getSnapshot(), workspaces = ctx.workspaces.list.getSnapshot()
      if (!id || workspaces.state === 'error' || sessions.phase === 'pending' || workspaces.phase === 'pending' || !sessions.ids.includes(id) || workspaces.archivedSessionIds.includes(id)) return false
      ctx.uiWorkspace.openSession(id); return true
    },
    subscribe: listener => { const changed = ctx.remote.$on('schedule/changed', listener); const reset = ctx.on('connection/reset', listener); return () => { changed(); reset() } },
  }
}
export async function batch(api, action, tasks, progress) {
  const ok = [], failed = []
  for (const task of tasks) {
    try {
      if (!eligible(task, action)) throw Error('ineligible')
      const base = {id: task.id, expectedUpdatedAt: task.updatedAt ?? null}
      await api.edit(action === 'delete' ? {...base, action} : {...base, action: 'update', patch: {active: action === 'resume'}}); ok.push(task.id)
    } catch (error) { failed.push({id: task.id, title: task.title, code: error.message}) }
    progress?.(ok.length + failed.length)
  }
  return {ok, failed}
}

/** Local calendar day, not the UTC day obtained from toISOString(). */
export function localDayKey(date) {
  const d = date instanceof Date ? date : new Date(date)
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}

/** Display zone of a native rule. Null means the browser's local zone. */
export function scheduleZone(task) {
  if (task?.timeZone) return task.timeZone
  const match = /^DTSTART(?:;TZID=([^:;]+))?:[^\n]*$/m.exec(task?.rrule ?? '')
  if (!match) return null
  if (match[1]) return match[1]
  return /Z$/m.test(task.rrule.split('\n')[0]) ? 'UTC' : null
}

/** Map wire/service error codes to localized, actionable messages. */
export function errorKey(code) {
  const value = String(code ?? 'unknown')
  if (value === 'schedule_conflict' || value === 'conflict') return 'error.conflict'
  if (value === 'schedule_not_found' || value === 'not_found') return 'error.missing'
  if (value === 'schedule_execution_pending' || value === 'pending') return 'error.pending'
  if (value === 'schedule_target_archived' || value === 'schedule/target-archived' || value === 'archived') return 'error.archived'
  if (value === 'workspace/not-found' || value === 'workspace_not_found') return 'error.workspaceMissing'
  if (value === 'not_future') return 'error.notFuture'
  if (value === 'invalid_time_zone') return 'error.invalidZone'
  if (['invalid_rule', 'invalid_selector', 'frequency_too_high', 'time_out_of_range', 'schedule/input-invalid'].includes(value)) return 'error.invalidRule'
  if (value === 'invalid_prompt') return 'error.invalidPrompt'
  if (value === 'ineligible') return 'error.ineligible'
  if (value === 'unconfirmed' || value === 'unknown') return 'error.unconfirmed'
  return 'error.unknown'
}

/** A small observable catalog with explicit loading, ready and error phases. */
export function createCatalogSource(load) {
  let state = { tasks: [], phase: 'loading', error: null, refreshing: false }
  let pending = null
  let queued = false
  const listeners = new Set()
  const emit = () => { for (const listener of [...listeners]) listener() }
  const refresh = () => {
    if (pending) { queued = true; return pending }
    pending = (async () => {
      let ok = false
      do {
        queued = false
        state = { ...state, refreshing: true, error: null, phase: state.tasks.length ? 'ready' : 'loading' }
        emit()
        try {
          const tasks = await load()
          state = { tasks: Array.isArray(tasks) ? tasks : [], phase: 'ready', error: null, refreshing: false }
          ok = true
        } catch (error) {
          state = { ...state, phase: 'error', error: error?.message || 'unknown', refreshing: false }
          ok = false
        }
      } while (queued)
      pending = null
      emit()
      return ok
    })()
    return pending
  }
  return {
    refresh,
    getSnapshot: () => state,
    subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener) },
  }
}
