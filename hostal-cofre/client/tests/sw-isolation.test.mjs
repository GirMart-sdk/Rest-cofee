import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const source = fs.readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8')
const origin = 'http://localhost:3001'

function worker({ online = true } = {}) {
  const stores = new Map()
  const handlers = {}
  const state = { claimed: false }
  const key = (request) => (typeof request === 'string' ? request : request.url)
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
    open: async (name) => {
      if (!stores.has(name)) stores.set(name, new Map())
      const store = stores.get(name)
      return {
        match: async (request) => store.get(key(request))?.clone(),
        put: async (request, response) => store.set(key(request), response.clone()),
      }
    },
    match: async (request) => {
      for (const store of stores.values()) {
        if (store.has(key(request))) return store.get(key(request)).clone()
      }
    },
  }
  vm.runInNewContext(source, {
    URL,
    Response,
    caches,
    self: {
      location: { origin },
      addEventListener: (type, callback) => {
        handlers[type] = callback
      },
      skipWaiting: async () => {},
      clients: {
        claim: async () => {
          state.claimed = true
        },
      },
    },
    fetch: async () => {
      if (!online) throw new Error('offline')
      return new Response('Coffee TH actual')
    },
  })
  return {
    caches,
    stores,
    state,
    async activate() {
      let pending
      handlers.activate({
        waitUntil: (value) => {
          pending = value
        },
      })
      await pending
    },
    async request(overrides = {}) {
      let pending
      handlers.fetch({
        request: { url: origin + '/', method: 'GET', mode: 'navigate', ...overrides },
        respondWith: (value) => {
          pending = value
        },
      })
      return pending ? await pending : null
    },
  }
}

test('navigation prefers the current server over a cached page', async () => {
  const sw = worker()
  const cache = await sw.caches.open('coffee-th-v3')
  await cache.put(origin + '/', new Response('pagina anterior'))
  assert.equal(await (await sw.request()).text(), 'Coffee TH actual')
})

test('offline fallback never serves a WINMEN cache entry', async () => {
  const sw = worker({ online: false })
  const foreign = await sw.caches.open('winmen-cache')
  await foreign.put(origin + '/', new Response('WINMEN'))
  const result = await sw.request()
  assert.equal(result.type, 'error')
})

test('offline fallback can use Coffee TH own cache', async () => {
  const sw = worker({ online: false })
  const own = await sw.caches.open('coffee-th-v3')
  await own.put(origin + '/', new Response('Coffee TH local'))
  assert.equal(await (await sw.request()).text(), 'Coffee TH local')
})

test('activation only removes previous Coffee TH caches', async () => {
  const sw = worker()
  for (const name of [
    'winmen-cache',
    'other-app',
    'coffee-th-v2',
    'hostal-cofee-v1',
    'coffee-th-v3',
  ]) {
    await sw.caches.open(name)
  }
  await sw.activate()
  assert.deepEqual([...sw.stores.keys()], ['winmen-cache', 'other-app', 'coffee-th-v3'])
  assert.equal(sw.state.claimed, true)
})

test('API, writes and other origins are never intercepted', async () => {
  const sw = worker()
  for (const overrides of [
    { url: origin + '/api/menu' },
    { url: origin + '/api' },
    { method: 'POST' },
    { url: 'http://localhost:3000/' },
  ])
    assert.equal(await sw.request(overrides), null)
})
