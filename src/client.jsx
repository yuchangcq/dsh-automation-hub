import React, { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Editor, editorI18n } from './Editor.jsx'
import { monthPlan } from './calendar.js'
import {
  batch, createApi, createCatalogSource, defaultFilter, describeTasks, eligible, errorKey, filterRows,
  localDayKey, next, readLabels, scheduleZone, splitTags, targetId, uniq, writeLabels,
} from './model.js'

const CSS = [
  '.ah-page{width:100%;height:100%;overflow:auto;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:14px/1.45 system-ui,sans-serif}',
  '.ah-wrap{max-width:1120px;margin:0 auto;padding:24px 32px 48px}',
  '.ah-head,.ah-actions,.ah-tabs,.ah-filters,.ah-batch,.ah-row-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
  '.ah-head{justify-content:space-between;margin-bottom:18px}.ah-title{font-size:24px;margin:0}.ah-sub,.ah-note,.ah-meta{color:var(--dsw-alias-label-secondary)}',
  '.ah-button,.ah-select,.ah-input,.ah-textarea{border:1px solid var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-layer-1,var(--dsw-alias-bg-base));color:inherit;border-radius:8px;padding:7px 10px;font:inherit}.ah-button{cursor:pointer}.ah-button:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}.ah-button:disabled{opacity:.45;cursor:not-allowed}',
  '.ah-button:focus-visible,.ah-select:focus-visible,.ah-input:focus-visible,.ah-textarea:focus-visible,.ah-event:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}',
  '.ah-primary{background:var(--dsw-alias-state-business-primary);color:var(--dsw-alias-label-primary-foreground);border:0}.ah-danger{color:var(--dsw-alias-state-error-primary);border-color:currentColor}',
  '.ah-editor{display:grid;gap:14px}.ah-field{display:grid;gap:6px;min-width:0}.ah-field input,.ah-field textarea,.ah-field select{min-width:0;width:100%;box-sizing:border-box}.ah-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;min-width:0}',
  '.ah-statgrid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px}.ah-stat{border:1px solid var(--dsw-alias-border-l3);border-radius:10px;padding:10px 14px}.ah-stat b{display:block;font-size:22px}.ah-stat span{color:var(--dsw-alias-label-secondary)}',
  '.ah-tabs{border-bottom:1px solid var(--dsw-alias-border-l3);margin-bottom:12px}.ah-tab{border:0;background:transparent;color:var(--dsw-alias-label-secondary);padding:9px 14px;cursor:pointer;border-bottom:2px solid transparent}.ah-tab.on{color:inherit;border-color:var(--dsw-alias-state-business-primary)}',
  '.ah-filters,.ah-batch{padding:10px 0}.ah-search{min-width:220px;flex:1}.ah-filter{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--dsw-alias-label-secondary)}.ah-filter select{max-width:220px}',
  '.ah-list{list-style:none;padding:0;margin:0;border:1px solid var(--dsw-alias-border-l3);border-radius:10px;overflow:hidden}.ah-row{display:grid;grid-template-columns:28px minmax(0,1fr) auto;gap:10px;align-items:center;padding:13px 14px;border-bottom:1px solid var(--dsw-alias-border-l3)}.ah-row:last-child{border:0}.ah-row:hover{background:var(--dsw-alias-interactive-bg-hover)}',
  '.ah-name{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ah-meta{display:flex;gap:7px;flex-wrap:wrap;font-size:12px;margin-top:3px}.ah-chip{border-radius:999px;padding:2px 7px;background:var(--dsw-alias-bg-layer-2,var(--dsw-alias-bg-base))}.ah-chip.ok{color:var(--dsw-alias-state-success-primary)}.ah-chip.warn{color:var(--dsw-alias-state-warn-label)}',
  '.ah-empty,.ah-detail{padding:28px;text-align:center;color:var(--dsw-alias-label-secondary)}.ah-error{color:var(--dsw-alias-state-error-primary);padding:8px 0}.ah-banner{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}.ah-failures{margin:8px 0;padding:10px 14px;border:1px solid var(--dsw-alias-state-error-primary);border-radius:8px;color:var(--dsw-alias-state-error-primary)}.ah-failures ul{margin:6px 0 0;padding-left:20px}',
  '.ah-modal{position:fixed;inset:0;background:var(--dsw-alias-bg-overlay);display:grid;place-items:center;padding:20px;z-index:20}.ah-dialog{width:min(720px,100%);max-height:90vh;overflow:auto;background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l2);border-radius:14px;padding:22px;box-sizing:border-box;outline:none}.ah-dialog h2{margin:0 0 16px;font-size:18px}.ah-confirm-list{max-height:160px;overflow:auto;padding-left:20px}',
  '.ah-calendar{display:grid;grid-template-columns:repeat(7,minmax(110px,1fr));border:1px solid var(--dsw-alias-border-l3);border-radius:10px;overflow:auto}.ah-calendar>*:nth-child(7n){border-right:0}.ah-weekday{text-align:center;padding:8px 4px;color:var(--dsw-alias-label-secondary);border-right:1px solid var(--dsw-alias-border-l3);border-bottom:1px solid var(--dsw-alias-border-l3);font-size:12px;font-weight:500}.ah-day{min-height:112px;padding:7px;border-right:1px solid var(--dsw-alias-border-l3);border-bottom:1px solid var(--dsw-alias-border-l3)}.ah-day.other{opacity:.45}.ah-day.today{box-shadow:inset 0 0 0 1px var(--dsw-alias-state-business-primary)}.ah-daynum{color:var(--dsw-alias-label-secondary);font-size:12px}',
  '.ah-event{display:block;width:100%;text-align:left;border:0;color:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:4px;padding:3px 5px;border-radius:5px;background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 18%,transparent);font-size:12px;line-height:1.5;font-family:inherit;cursor:pointer}.ah-event:hover{background:color-mix(in srgb,var(--dsw-alias-state-business-primary) 28%,transparent)}',
  '.ah-history-item{margin:10px 0;padding:10px;border:1px solid var(--dsw-alias-border-l3);border-radius:8px;overflow-wrap:anywhere}.ah-history-prompt{margin-top:4px;white-space:pre-wrap}.ah-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}',
  '@media(max-width:760px){.ah-wrap{padding:18px 16px}.ah-head{align-items:flex-start;flex-direction:column}.ah-statgrid{grid-template-columns:repeat(2,1fr)}.ah-row{grid-template-columns:24px minmax(0,1fr)}.ah-row-actions{grid-column:2}.ah-pair{grid-template-columns:1fr}}',
].join('')

function showTime(value, zone) {
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  const tz = zone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  try {
    return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: tz }).format(new Date(n)) + ' · ' + tz
  } catch {
    return new Date(n).toLocaleString()
  }
}

function HubIcon({ size = 20 }) {
  return <svg width={size} height={size} viewBox='0 0 36 36' fill='none' aria-hidden='true'><path d='M14 26H10.5A3.5 3.5 0 0 1 7 22.5V12a3.5 3.5 0 0 1 3.5-3.5h12A3.5 3.5 0 0 1 26 12v2M7 14h13M12 6.5V10M21 6.5V10' stroke='currentColor' strokeWidth='2.3' strokeLinecap='round'/><circle cx='22.7' cy='22.6' r='6.6' stroke='currentColor' strokeWidth='2.3'/><path d='M22.7 19.1v3.8l2.4 1.5' stroke='currentColor' strokeWidth='2.3' strokeLinecap='round'/></svg>
}

function Modal({ title, busy, onClose, children }) {
  const titleId = useId()
  const dialogRef = useRef(null)
  const closeRef = useRef(onClose)
  const busyRef = useRef(busy)
  const previousRef = useRef(typeof document !== 'undefined' ? document.activeElement : null)
  closeRef.current = onClose
  busyRef.current = busy
  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.contains(document.activeElement)) dialog.focus()
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        if (busyRef.current) return
        event.preventDefault(); event.stopPropagation(); closeRef.current(); return
      }
      if (event.key !== 'Tab') return
      const node = dialogRef.current
      if (!node) return
      const items = [...node.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')]
        .filter(el => el.offsetParent !== null && !el.hasAttribute('hidden'))
      if (!items.length) { event.preventDefault(); node.focus(); return }
      const first = items[0], last = items[items.length - 1], active = document.activeElement
      if (!node.contains(active)) { event.preventDefault(); (event.shiftKey ? last : first).focus() }
      else if (event.shiftKey && active === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      const previous = previousRef.current
      queueMicrotask(() => {
        if (previous && previous.isConnected && typeof previous.focus === 'function') return previous.focus()
        const fallback = document.querySelector('.ah-title')
        if (fallback) { fallback.tabIndex = -1; fallback.focus() }
      })
    }
  }, [])
  return <div className='ah-modal' onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose() }}>
    <div className='ah-dialog' ref={dialogRef} role='dialog' aria-modal='true' aria-labelledby={titleId} tabIndex={-1}>
      <h2 id={titleId}>{title}</h2>{children}
    </div>
  </div>
}

function Row({ row, checked, busy, toggle, onEdit, onRun, onPause, onResume, onDelete, onHistory, onOpen, t }) {
  const task = row.task
  const sid = targetId(task)
  const locked = busy || task.executionActive
  return <li className='ah-row'>
    <input type='checkbox' checked={checked} disabled={busy} onChange={() => toggle(task.id)} aria-label={task.title} />
    <div>
      <div className='ah-name'>{task.title}</div>
      <div className='ah-meta'>
        <span className={'ah-chip ' + (task.status === 'active' ? 'ok' : 'warn')}>{t(task.status)}</span>
        {task.executionActive && <span className='ah-chip warn'>{t('running')}</span>}
        <span>{t('nextAt', { time: showTime(next(task), scheduleZone(task)) })}</span>
        {row.workspace && <span>{row.workspace}</span>}
        {row.workspaceMissing && <span className='ah-chip warn'>{t('workspaceMissing')}</span>}
        {!row.workspace && !row.workspaceMissing && row.path && <span>{row.path}</span>}
        {row.group && <span>{row.group}</span>}
        {row.tags.map(tag => <span className='ah-chip' key={tag}>#{tag}</span>)}
        <span title={task.prompt}>{task.prompt}</span>
      </div>
    </div>
    <div className='ah-row-actions'>
      <button type='button' className='ah-button' disabled={busy} onClick={onEdit}>{t('edit')}</button>
      {task.status === 'active' && <button type='button' className='ah-button' disabled={locked} onClick={onPause}>{t('pause')}</button>}
      {task.status === 'paused' && <button type='button' className='ah-button' disabled={locked} onClick={onResume}>{t('resume')}</button>}
      <button type='button' className='ah-button' disabled={locked} onClick={onRun}>{t('run')}</button>
      <button type='button' className='ah-button' disabled={busy} onClick={onHistory}>{t('history')}</button>
      {sid && <button type='button' className='ah-button' disabled={busy} onClick={onOpen}>{t('open')}</button>}
      <button type='button' className='ah-button ah-danger' disabled={locked} onClick={onDelete}>{t('delete')}</button>
    </div>
  </li>
}

function Hub({ source, api, sessions, workspaces, t }) {
  const catalog = useSyncExternalStore(source.subscribe, source.getSnapshot, source.getSnapshot)
  const tasks = catalog.tasks
  const ss = useSyncExternalStore(cb => sessions.subscribe(cb), () => sessions.getSnapshot(), () => sessions.getSnapshot())
  const ws = useSyncExternalStore(cb => workspaces.subscribe(cb), () => workspaces.getSnapshot(), () => workspaces.getSnapshot())
  const [filter, setFilter] = useState(defaultFilter)
  const [labels, setLabels] = useState(() => readLabels(window.localStorage))
  const [selected, setSelected] = useState(new Set())
  const [tab, setTab] = useState('list')
  const [month, setMonth] = useState(new Date())
  const [editing, setEditing] = useState(undefined)
  const [confirming, setConfirming] = useState(null)
  const [history, setHistory] = useState(null)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [failures, setFailures] = useState([])
  const [group, setGroup] = useState('')
  const [tagText, setTagText] = useState('')
  const bodyRef = useRef(null)
  const historyRequest = useRef(0)

  useEffect(() => { source.refresh() }, [source])
  const initialLoading = catalog.phase === 'loading' && tasks.length === 0
  const initialError = catalog.phase === 'error' && tasks.length === 0
  const modalOpen = editing !== undefined || confirming !== null
  useEffect(() => {
    const el = bodyRef.current
    if (!el) return
    if (modalOpen) el.setAttribute('inert', '')
    else el.removeAttribute('inert')
  }, [modalOpen])

  const items = ws.items ?? []
  const workspaceReady = ws.phase === 'ready'
  const rows = useMemo(() => describeTasks(tasks, labels, items, ss, workspaceReady), [tasks, labels, items, ss, workspaceReady])
  const visible = useMemo(() => filterRows(rows, filter), [rows, filter])
  useEffect(() => {
    const ids = new Set(visible.map(row => row.task.id))
    setSelected(old => {
      let changed = false
      const nextSet = new Set()
      for (const id of old) { if (ids.has(id)) nextSet.add(id); else changed = true }
      return changed ? nextSet : old
    })
  }, [visible])
  const chosen = visible.filter(row => selected.has(row.task.id))
  const chosenCount = chosen.length
  const chosenTasks = chosen.map(row => row.task)
  const pausable = chosenTasks.filter(task => eligible(task, 'pause'))
  const resumable = chosenTasks.filter(task => eligible(task, 'resume'))
  const deletable = chosenTasks.filter(task => eligible(task, 'delete'))
  const groups = uniq(rows.map(row => row.group))
  const tags = uniq(rows.flatMap(row => row.tags))
  const places = []
  if (workspaceReady) {
    const seenPlaces = new Set()
    for (const row of rows) {
      if (!row.workspaceId || seenPlaces.has(row.workspaceId) || (!row.workspace && !row.workspaceMissing)) continue
      seenPlaces.add(row.workspaceId)
      places.push({ id: row.workspaceId, label: row.workspace || t('workspaceMissing') })
    }
  }
  const stats = {
    all: tasks.length,
    active: tasks.filter(task => task.status === 'active').length,
    paused: tasks.filter(task => task.status === 'paused').length,
    ended: tasks.filter(task => task.status === 'ended').length,
  }
  const monthStart = new Date(month.getFullYear(), month.getMonth(), 1)
  const begin = new Date(monthStart.getFullYear(), monthStart.getMonth(), 1 - monthStart.getDay())
  const days = Array.from({ length: 42 }, (_, i) => new Date(begin.getFullYear(), begin.getMonth(), begin.getDate() + i))
  const weekdays = useMemo(() => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(new Date(2026, 0, 4 + i))), [])
  const plan = useMemo(() => monthPlan(tasks, month.getFullYear(), month.getMonth() + 1), [tasks, month])
  const byId = new Map(rows.map(row => [row.task.id, row]))
  const todayKey = localDayKey(new Date())
  const limitedNames = plan.limited.map(id => byId.get(id)?.task.title ?? id)

  const updateFilter = patch => { setFilter(old => ({ ...old, ...patch })); setSelected(new Set()); setFailures([]) }
  const toggle = id => setSelected(old => { const nextSet = new Set(old); if (nextSet.has(id)) nextSet.delete(id); else nextSet.add(id); return nextSet })
  const openEditor = (task = null) => { setConfirming(null); setFailures([]); setEditing(task) }
  const requestDelete = targets => { if (!targets.length || busy) return; setEditing(undefined); setConfirming(targets) }

  const mutate = async (operation, successKey, params) => {
    setBusy(true); setError(''); setMessage(''); setFailures([])
    try { await operation(); await source.refresh(); if (successKey) setMessage(t(successKey, params)) }
    catch (e) { setError(t(errorKey(e?.message || String(e)))); await source.refresh() }
    finally { setBusy(false) }
  }
  const act = (name, task) => mutate(async () => {
    if (name === 'run') await api.run(task)
    else await api.edit({ id: task.id, action: 'update', patch: { active: name === 'resume' }, expectedUpdatedAt: task.updatedAt ?? null })
  }, name === 'run' ? 'runQueued' : name === 'pause' ? 'pauseDone' : 'resumeDone')

  const executeBatch = async (action, targets) => {
    if (!targets.length || busy) return
    setBusy(true); setError(''); setMessage(''); setFailures([])
    try {
      const result = await batch(api, action, targets)
      await source.refresh()
      if (result.ok.length) setSelected(old => { const nextSet = new Set(old); for (const id of result.ok) nextSet.delete(id); return nextSet })
      if (result.failed.length) setFailures(result.failed)
      if (result.ok.length && !result.failed.length) {
        if (targets.length === 1) setMessage(t(action === 'delete' ? 'deleted' : action === 'pause' ? 'pauseDone' : 'resumeDone'))
        else setMessage(t('batchDone', { n: result.ok.length }))
      } else if (result.failed.length && targets.length === 1) setError(t(errorKey(result.failed[0].code)))
      else if (result.failed.length) setMessage(t('batchPartial', { ok: result.ok.length, failed: result.failed.length }))
    } catch (e) { setError(t(errorKey(e?.message || String(e)))); await source.refresh() }
    finally { setBusy(false); setConfirming(null) }
  }

  const saveLabels = add => {
    const ids = chosen.map(row => row.task.id)
    if (!ids.length) return
    try {
      const nextLabels = writeLabels(window.localStorage, ids, { group: add ? undefined : group, tags: splitTags(tagText), add })
      setLabels(nextLabels); setMessage(t('labelSaved')); setError('')
    } catch { setError(t('error.unknown')) }
  }

  const save = async request => {
    setBusy(true); setError(''); setMessage(''); setFailures([])
    try {
      await api.save(Boolean(editing), request)
      await source.refresh()
      setMessage(t('saved')); setEditing(undefined)
    } catch (e) { setError(t(errorKey(e?.message || String(e)))); await source.refresh() }
    finally { setBusy(false) }
  }

  const open = id => { if (!api.open(id)) setError(t('sessionUnavailable')) }
  const loadHistory = async task => {
    setTab('history')
    const requestId = ++historyRequest.current
    setError(''); setMessage(''); setFailures([]); setHistoryLoading(true)
    try { const page = await api.history(task.id); if (requestId === historyRequest.current) setHistory({ task, page }) }
    catch (e) { if (requestId === historyRequest.current) setError(t(errorKey(e?.message || String(e)))) }
    finally { if (requestId === historyRequest.current) setHistoryLoading(false) }
  }
  const loadMoreHistory = async () => {
    if (!history?.page.nextBefore || historyLoading) return
    const requestId = ++historyRequest.current
    setHistoryLoading(true); setError('')
    try {
      const page = await api.history(history.task.id, history.page.nextBefore)
      if (requestId === historyRequest.current) setHistory(old => old && old.task.id === history.task.id ? { task: old.task, page: { ...page, records: [...old.page.records, ...(page.records ?? [])] } } : old)
    } catch (e) { if (requestId === historyRequest.current) setError(t(errorKey(e?.message || String(e)))) }
    finally { if (requestId === historyRequest.current) setHistoryLoading(false) }
  }

  const tabIds = ['list', 'calendar', 'history']
  const onTabKey = (event, index) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
    event.preventDefault()
    const nextTab = tabIds[(index + (event.key === 'ArrowRight' ? 1 : -1) + tabIds.length) % tabIds.length]
    setTab(nextTab)
    document.getElementById('ah-tab-' + nextTab)?.focus()
  }
  const confirmTitle = confirming ? t(confirming.length === 1 ? 'deleteTitle' : 'deleteBatchTitle', { n: confirming.length }) : ''

  return <div className='ah-page'>
    <style>{CSS}</style>
    <div className='ah-wrap' ref={bodyRef} aria-hidden={modalOpen || undefined}>
      <header className='ah-head'>
        <div>
          <h1 className='ah-title' tabIndex={-1}>{t('title')}</h1>
          <p className='ah-sub'>{t('subtitle')}</p>
        </div>
        <div className='ah-actions'>
          <button type='button' className='ah-button ah-primary' disabled={busy} onClick={() => openEditor(null)}>＋ {t('new')}</button>
          <button type='button' className='ah-button' disabled={catalog.refreshing || busy} onClick={() => source.refresh()}>{catalog.refreshing ? t('refreshing') : t('refresh')}</button>
        </div>
      </header>
      <div className='ah-statgrid'>
        {['all', 'active', 'paused', 'ended'].map(key => <div className='ah-stat' key={key}><b>{initialLoading || initialError ? '—' : stats[key]}</b><span>{t(key)}</span></div>)}
      </div>
      {catalog.phase === 'error' && tasks.length > 0 && <div className='ah-error ah-banner' role='alert'>
        <span>{t('refreshFailed', { reason: t(errorKey(catalog.error)) })}</span>
        <button type='button' className='ah-button' disabled={catalog.refreshing || busy} onClick={() => source.refresh()}>{t('retry')}</button>
      </div>}
      {message && <div className='ah-note' role='status'>{message}</div>}
      {error && <div className='ah-error' role='alert'>{error}</div>}
      {failures.length > 0 && <div className='ah-failures' role='alert'>
        <strong>{t('failureDetails')}</strong>
        <ul>{failures.map((failure, i) => <li key={failure.id ?? i}>{failure.title || failure.id}：{t(errorKey(failure.code))}</li>)}</ul>
      </div>}

      {initialLoading ? <div className='ah-empty' role='status'>{t('loading')}</div>
        : initialError ? <div className='ah-empty' role='alert'>{t('loadFailed', { reason: t(errorKey(catalog.error)) })}<div><button type='button' className='ah-button' onClick={() => source.refresh()}>{t('retry')}</button></div></div>
          : <>
            <div className='ah-tabs' role='tablist' aria-label={t('views')}>
              {[['list', 'list'], ['calendar', 'calendar'], ['history', 'history']].map(([id, label], index) => <button
                key={id} id={'ah-tab-' + id} type='button' role='tab' aria-selected={tab === id}
                aria-controls={tab === id ? 'ah-panel-' + id : undefined} tabIndex={tab === id ? 0 : -1}
                className={'ah-tab ' + (tab === id ? 'on' : '')} onClick={() => setTab(id)} onKeyDown={event => onTabKey(event, index)}
              >{t(label)}</button>)}
            </div>

            {tab === 'list' && <div role='tabpanel' id='ah-panel-list' aria-labelledby='ah-tab-list'>
              <div className='ah-filters'>
                <input className='ah-input ah-search' aria-label={t('search')} value={filter.search} placeholder={t('search')} onChange={e => updateFilter({ search: e.target.value })} />
                <label className='ah-filter'>{t('state')}<select className='ah-select' aria-label={t('state')} value={filter.state} onChange={e => updateFilter({ state: e.target.value })}>
                  <option value='all'>{t('all')}</option><option value='active'>{t('active')}</option><option value='paused'>{t('paused')}</option><option value='ended'>{t('ended')}</option>
                </select></label>
                <label className='ah-filter'>{t('workspace')}<select className='ah-select' aria-label={t('workspace')} value={filter.workspace} onChange={e => updateFilter({ workspace: e.target.value })}>
                  <option value=''>{t('all')}</option><option value='-'>{t('ungrouped')}</option>{places.map(place => <option key={place.id} value={place.id}>{place.label}</option>)}
                </select></label>
                <label className='ah-filter'>{t('group')}<select className='ah-select' aria-label={t('group')} value={filter.group} onChange={e => updateFilter({ group: e.target.value })}>
                  <option value=''>{t('all')}</option><option value='-'>{t('ungrouped')}</option>{groups.filter(Boolean).map(x => <option key={x} value={x}>{x}</option>)}
                </select></label>
                <label className='ah-filter'>{t('tag')}<select className='ah-select' aria-label={t('tag')} value={filter.tag} onChange={e => updateFilter({ tag: e.target.value })}>
                  <option value=''>{t('all')}</option>{tags.map(x => <option key={x} value={x}>{x}</option>)}
                </select></label>
              </div>
              <div className='ah-batch'>
                <button type='button' className='ah-button' disabled={busy || visible.length === 0} onClick={() => setSelected(new Set(visible.map(row => row.task.id)))}>{t('selectVisible')}</button>
                {chosenCount > 0 && <button type='button' className='ah-button' disabled={busy} onClick={() => setSelected(new Set())}>{t('clearSelection')}</button>}
                <span className='ah-note'>{t('selected', { n: chosenCount })}</span>
                {chosenCount > 0 && <>
                  <button type='button' className='ah-button' disabled={busy || pausable.length === 0} onClick={() => executeBatch('pause', pausable)}>{t('pauseCount', { n: pausable.length })}</button>
                  <button type='button' className='ah-button' disabled={busy || resumable.length === 0} onClick={() => executeBatch('resume', resumable)}>{t('resumeCount', { n: resumable.length })}</button>
                  <button type='button' className='ah-button ah-danger' disabled={busy || deletable.length === 0} onClick={() => requestDelete(deletable)}>{t('deleteCount', { n: deletable.length })}</button>
                  <input className='ah-input' aria-label={t('groupName')} value={group} placeholder={t('groupName')} disabled={busy} onChange={e => setGroup(e.target.value)} />
                  <input className='ah-input' aria-label={t('tags')} value={tagText} placeholder={t('tags')} disabled={busy} onChange={e => setTagText(e.target.value)} />
                  <button type='button' className='ah-button' disabled={busy} onClick={() => saveLabels(false)}>{t('saveLabels')}</button>
                  <button type='button' className='ah-button' disabled={busy} onClick={() => saveLabels(true)}>{t('addLabels')}</button>
                </>}
              </div>
              <ul className='ah-list'>
                {visible.length === 0 ? <li className='ah-empty'>{tasks.length === 0 ? t('noTasks') : t('empty')}</li>
                  : visible.map(row => <Row key={row.task.id} row={row} checked={selected.has(row.task.id)} busy={busy} toggle={toggle} t={t}
                    onEdit={() => openEditor(row.task)} onRun={() => act('run', row.task)} onPause={() => act('pause', row.task)} onResume={() => act('resume', row.task)}
                    onDelete={() => requestDelete([row.task])} onHistory={() => loadHistory(row.task)} onOpen={() => open(targetId(row.task))} />)}
              </ul>
            </div>}

            {tab === 'calendar' && <div role='tabpanel' id='ah-panel-calendar' aria-labelledby='ah-tab-calendar'>
              <div className='ah-actions' style={{ marginBottom: 12 }}>
                <button type='button' className='ah-button' aria-label={t('previousMonth')} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button>
                <strong>{month.toLocaleDateString(undefined, { year: 'numeric', month: 'long' })}</strong>
                <button type='button' className='ah-button' aria-label={t('nextMonth')} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button>
              </div>
              {limitedNames.length > 0 && <p className='ah-note'>{t('limitedTasks', { names: limitedNames.join('、') })}</p>}
              <div className='ah-calendar'>
                {weekdays.map((name, i) => <div className='ah-weekday' key={name + i}>{name}</div>)}
                {days.map(day => {
                  const key = localDayKey(day)
                  const events = plan.days[key] ?? []
                  const inMonth = day.getMonth() === month.getMonth() && day.getFullYear() === month.getFullYear()
                  return <div className={'ah-day' + (inMonth ? '' : ' other') + (key === todayKey ? ' today' : '')} key={key} aria-label={day.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) + (key === todayKey ? ' · ' + t('today') : '')}>
                    <div className='ah-daynum'>{day.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}</div>
                    {events.map(event => {
                      const row = byId.get(event.id)
                      const title = row?.task.title ?? event.id
                      return <button type='button' className='ah-event' key={event.id} title={row?.task.prompt} disabled={busy} onClick={() => { if (row) openEditor(row.task) }}>{title}{event.count > 1 ? ' ×' + event.count : ''}</button>
                    })}
                  </div>
                })}
              </div>
            </div>}

            {tab === 'history' && <div role='tabpanel' id='ah-panel-history' aria-labelledby='ah-tab-history' className='ah-detail'>
              <h2>{t('history')}</h2>
              {history ? <div>
                <strong>{history.task.title}</strong>
                <p className='ah-note'>{t('historyCaptured')}</p>
                {history.page.records?.map((record, i) => <div className='ah-history-item' key={record.messageId || i}>
                  <div>{showTime(Date.parse(record.deliveredAt), scheduleZone(history.task))} · {record.targetSessionId}</div>
                  <div className='ah-note ah-history-prompt'>{record.prompt || t('legacyRecord')}</div>
                  <button type='button' className='ah-button' disabled={busy} onClick={() => open(record.targetSessionId)}>{t('open')}</button>
                </div>)}
                {!history.page.records?.length && <p>{t('noHistory')}</p>}
                {history.page.nextBefore && <div><button type='button' className='ah-button' disabled={historyLoading || busy} onClick={loadMoreHistory}>{historyLoading ? t('loading') : t('loadMore')}</button></div>}
                {history.page.earlierRecordsPruned && <p className='ah-note'>{t('historyPruned')}</p>}
                {history.page.retention && <p className='ah-note'>{t('retention', { days: history.page.retention.days, records: history.page.retention.records })}</p>}
              </div> : <p>{historyLoading ? t('loading') : t('chooseHistory')}</p>}
            </div>}
          </>}
    </div>

    {editing !== undefined && <Modal title={editing ? t('edit') : t('new')} busy={busy} onClose={() => setEditing(undefined)}>
      {error && <div className='ah-error' role='alert'>{error}</div>}
      <Editor key={editing?.id ?? 'create'} task={editing} workspaces={items} onSave={save} onCancel={() => setEditing(undefined)} busy={busy} t={t} />
    </Modal>}

    {confirming !== null && <Modal title={confirmTitle} busy={busy} onClose={() => setConfirming(null)}>
      {confirming.length === 1 ? <p>{t('deleteBody', { title: confirming[0].title })}</p>
        : <><p>{t('deleteBatchBody', { n: confirming.length })}</p><ul className='ah-confirm-list'>{confirming.map(task => <li key={task.id}>{task.title}</li>)}</ul></>}
      <div className='ah-actions'>
        <button type='button' className='ah-button' autoFocus disabled={busy} onClick={() => setConfirming(null)}>{t('cancel')}</button>
        <button type='button' className='ah-button ah-danger' disabled={busy} onClick={() => executeBatch('delete', confirming)}>{busy ? t('deleting') : t('confirmDelete')}</button>
      </div>
    </Modal>}
  </div>
}

export const i18n = {
  zh: {
    ...editorI18n.zh,
    title: '自动化任务中心', subtitle: '增强管理 DSH 原生自动化任务，官方入口仍然保留；分类标签只保存在本机浏览器。',
    new: '新建任务', refresh: '刷新', refreshing: '刷新中…', retry: '重试', loading: '正在加载…',
    all: '全部', active: '已开启', paused: '已暂停', ended: '已结束', running: '执行中', state: '状态',
    list: '任务列表', calendar: '月历', history: '投递记录', views: '任务视图',
    search: '搜索名称、指令或任务 ID', workspace: '工作区', group: '分组', tag: '标签', ungrouped: '未分组', workspaceMissing: '工作区已删除',
    selectVisible: '全选当前结果', clearSelection: '清空选择', selected: '已选 {n} 项', groupName: '分组名称', tags: '标签，用逗号分隔',
    saveLabels: '保存分类', addLabels: '追加标签', labelSaved: '分类已保存',
    edit: '编辑', pause: '暂停', resume: '恢复', delete: '删除', run: '立即执行', open: '打开会话',
    pauseCount: '暂停（{n}）', resumeCount: '恢复（{n}）', deleteCount: '删除（{n}）',
    empty: '没有匹配的任务', noTasks: '还没有自动化任务，可以点击“新建任务”。',
    loadFailed: '加载任务失败：{reason}', refreshFailed: '刷新失败，以下为上次读取结果：{reason}',
    nextAt: '下次：{time}', sessionUnavailable: '关联会话不可用',
    saved: '已保存', deleted: '已删除', pauseDone: '已暂停', resumeDone: '已恢复', runQueued: '已提交立即执行',
    batchDone: '已处理 {n} 个任务', batchPartial: '部分完成：{ok} 项成功，{failed} 项失败。', failureDetails: '以下操作未完成：',
    deleteTitle: '删除这个任务？', deleteBatchTitle: '删除选中的 {n} 个任务？',
    deleteBody: '“{title}”及其已保存的投递记录将被删除。关联会话会保留，删除无法撤销。',
    deleteBatchBody: '以下 {n} 个任务及其已保存的投递记录将被删除。关联会话会保留，删除无法撤销。',
    cancel: '取消', confirmDelete: '确认删除', deleting: '正在删除…',
    previousMonth: '上个月', nextMonth: '下个月', today: '今天',
    limitedTasks: '以下复杂规则仅显示下次投递，月历不是完整预测：{names}',
    legacyRecord: '旧记录没有保存指令', noHistory: '没有已保存的投递记录', chooseHistory: '在任务行点击“投递记录”查看',
    historyCaptured: '投递记录确认指令已进入会话，不代表任务执行成功。', loadMore: '加载更多', historyPruned: '更早的记录已按保留规则清理。',
    retention: '每条任务保留最近 {records} 条、{days} 天内的投递记录。',
    'error.conflict': '任务已被更新，请刷新后重试。', 'error.missing': '任务已不存在，请刷新列表。',
    'error.pending': '任务正在执行或尚未到下一次可投递时间。', 'error.archived': '关联会话已归档，无法投递或打开。',
    'error.workspaceMissing': '目标工作区已被删除，无法投递；请为任务重新选择工作区。',
    'error.notFuture': '运行时间必须在未来。', 'error.invalidZone': '时区无效，请填写如 Asia/Shanghai 或 UTC。',
    'error.invalidRule': '定时规则无效或过于频繁，请检查输入。', 'error.invalidPrompt': '任务名称或指令无效。',
    'error.ineligible': '任务正在执行或当前状态不支持此操作。', 'error.unconfirmed': '无法确认操作结果，请刷新后核对。',
    'error.unknown': '操作失败，请稍后重试。',
  },
  en: {
    ...editorI18n.en,
    title: 'Automation hub', subtitle: 'Enhance native DSH tasks; the official entry remains available. Labels stay in this browser.',
    new: 'New task', refresh: 'Refresh', refreshing: 'Refreshing…', retry: 'Retry', loading: 'Loading…',
    all: 'All', active: 'Active', paused: 'Paused', ended: 'Ended', running: 'Running', state: 'State',
    list: 'Tasks', calendar: 'Calendar', history: 'Deliveries', views: 'Task views',
    search: 'Search title, instruction or task ID', workspace: 'Workspace', group: 'Group', tag: 'Tag', ungrouped: 'Ungrouped', workspaceMissing: 'Deleted workspace',
    selectVisible: 'Select visible', clearSelection: 'Clear selection', selected: '{n} selected', groupName: 'Group name', tags: 'Tags, comma separated',
    saveLabels: 'Save labels', addLabels: 'Add tags', labelSaved: 'Labels saved',
    edit: 'Edit', pause: 'Pause', resume: 'Resume', delete: 'Delete', run: 'Run now', open: 'Open session',
    pauseCount: 'Pause ({n})', resumeCount: 'Resume ({n})', deleteCount: 'Delete ({n})',
    empty: 'No matching tasks', noTasks: 'No automation tasks yet. Use New task to create one.',
    loadFailed: 'Could not load tasks: {reason}', refreshFailed: 'Refresh failed; showing the last loaded tasks: {reason}',
    nextAt: 'Next: {time}', sessionUnavailable: 'Linked session unavailable',
    saved: 'Saved', deleted: 'Deleted', pauseDone: 'Paused', resumeDone: 'Resumed', runQueued: 'Run queued',
    batchDone: 'Processed {n} tasks', batchPartial: 'Partially completed: {ok} succeeded, {failed} failed.', failureDetails: 'These operations did not complete:',
    deleteTitle: 'Delete this task?', deleteBatchTitle: 'Delete {n} selected tasks?',
    deleteBody: '“{title}” and its saved delivery receipts will be deleted. Linked sessions remain. This cannot be undone.',
    deleteBatchBody: 'These {n} tasks and their saved delivery receipts will be deleted. Linked sessions remain. This cannot be undone.',
    cancel: 'Cancel', confirmDelete: 'Delete', deleting: 'Deleting…',
    previousMonth: 'Previous month', nextMonth: 'Next month', today: 'Today',
    limitedTasks: 'Only the next delivery is shown for these complex rules; the calendar is not a complete projection: {names}',
    legacyRecord: 'Legacy record has no saved instruction', noHistory: 'No saved delivery receipts', chooseHistory: 'Choose Deliveries on a task row',
    historyCaptured: 'Receipts confirm inbox delivery, not successful completion.', loadMore: 'Load more', historyPruned: 'Earlier records were removed by the retention policy.',
    retention: 'Each task keeps up to {records} receipts from the last {days} days.',
    'error.conflict': 'The task changed. Refresh and try again.', 'error.missing': 'The task no longer exists. Refresh the list.',
    'error.pending': 'The task is running or not yet eligible for another delivery.', 'error.archived': 'The linked session is archived and cannot receive or open.',
    'error.workspaceMissing': 'The destination workspace was deleted. Choose another workspace for this task.',
    'error.notFuture': 'The run time must be in the future.', 'error.invalidZone': 'Invalid time zone. Use a name such as Asia/Shanghai or UTC.',
    'error.invalidRule': 'The schedule is invalid or too frequent. Check the fields.', 'error.invalidPrompt': 'The task name or instructions are invalid.',
    'error.ineligible': 'The task is running or its state does not allow this action.', 'error.unconfirmed': 'The outcome could not be confirmed. Refresh and check before retrying.',
    'error.unknown': 'The action failed. Try again later.',
  },
}

export const inject = ['slots', 'locale', 'remote', 'remote:schedule', 'sessions', 'workspaces', 'uiWorkspace']
export function apply(ctx) {
  ctx.effect(() => ctx.locale.register('automation.hub', i18n), 'automation-hub dictionaries')
  const t = ctx.locale.bind('automation.hub')
  const api = createApi(ctx)
  const source = createCatalogSource(() => api.catalog())
  ctx.effect(() => api.subscribe(() => { source.refresh() }), 'automation-hub schedule updates')
  ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'automation-hub', locale: 'automation.hub', inject: () => ({ source, api, t, sessions: ctx.sessions.list, workspaces: ctx.workspaces.list }) }, Hub)), 'automation-hub main panel')
  ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id: 'automation-hub', order: 11, label: () => t('title') }, HubIcon)), 'automation-hub sidebar entry')
  source.refresh()
}
