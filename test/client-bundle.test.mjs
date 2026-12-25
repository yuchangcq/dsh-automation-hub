import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const bundle = readFileSync(new URL('../client.js', import.meta.url), 'utf8')

function loadBundle() {
  let entry
  const sandbox = { window: { __ModuleLoader__: { load(value) { entry = value } } } }
  vm.runInNewContext(bundle, sandbox, { filename: 'client.js' })
  assert.equal(entry?.id, 'dsh-automation-hub')
  assert.equal(typeof entry?.factory, 'function')
  // The module is evaluated and apply() is wired without a browser renderer; React is only referenced by components.
  const React = new Proxy(function () {}, {
    get(_target, prop) {
      if (prop === '__esModule') return false
      if (prop === 'default') return React
      if (prop === Symbol.toPrimitive) return undefined
      return function () {}
    },
  })
  const required = []
  const exports = entry.factory(id => {
    required.push(id)
    if (id === 'react') return React
    throw new Error('unexpected client runtime import: ' + id)
  })
  assert.ok(required.length > 0)
  assert.deepEqual([...new Set(required)], ['react'])
  return exports
}

test('built client bundle exports the migrated inject key, locale keys and slot/event wiring', async () => {
  const exports = loadBundle()
  // Arrays from the vm realm have a different prototype; compare their host-realm values.
  assert.deepEqual(Array.from(exports.inject), ['slots', 'locale', 'remote', 'remote:schedule', 'sessions', 'workspaces', 'uiWorkspace'])
  for (const locale of ['zh', 'en']) {
    for (const key of ['workspaceMissing', 'edit.workspaceMissing', 'error.workspaceMissing']) {
      assert.equal(typeof exports.i18n[locale][key], 'string', locale + ':' + key)
    }
  }
  const calls = { effects: [], locales: [], slots: [], remoteEvents: [], connectionEvents: [], catalogCalls: 0 }
  const snapshot = () => ({ items: [], phase: 'ready', state: 'idle', archivedSessionIds: [] })
  const subscribe = () => () => {}
  const ctx = {
    effect(fn, label) { calls.effects.push(label); return fn() },
    locale: {
      register(ns) { calls.locales.push(ns); return () => {} },
      bind() { return key => key },
    },
    slots: {
      inject(_hole, fn) { return fn() },
      register(options) { calls.slots.push({ name: options.name, key: options.key, id: options.id }); return () => {} },
    },
    remote: {
      schedule: {
        async catalog() { calls.catalogCalls += 1; return { ok: true, value: [] } },
      },
      $on(event) { calls.remoteEvents.push(event); return () => {} },
    },
    on(event) { calls.connectionEvents.push(event); return () => {} },
    sessions: { list: { getSnapshot: snapshot, subscribe } },
    workspaces: { list: { getSnapshot: snapshot, subscribe } },
    uiWorkspace: { openSession() {} },
  }
  exports.apply(ctx)
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(calls.locales, ['automation.hub'])
  assert.equal(calls.effects.length, 4)
  assert.ok(calls.slots.some(slot => slot.name === 'main' && slot.key === 'automation-hub'))
  assert.ok(calls.slots.some(slot => slot.name === 'sidebar.panellist' && slot.id === 'automation-hub'))
  assert.deepEqual(calls.remoteEvents, ['schedule/changed'])
  assert.deepEqual(calls.connectionEvents, ['connection/reset'])
  assert.equal(calls.catalogCalls, 1)
})
