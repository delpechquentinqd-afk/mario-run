const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const source = name => readFileSync(path.join(root, 'src', name), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));

// Execute the real worker with the browser's asynchronous event and cache
// semantics. The prior version stays intact when a new install fails; each CacheStorage namespace is shared
// between the two test scopes just as it is for two paths on one origin.
function shellResponse(url) {
  const path = new URL(url).pathname;
  if (path.endsWith('.gz')) return new Response(new Uint8Array([31,139,8,0]), {headers:{'Content-Type':'application/gzip'}});
  if (path.endsWith('.png')) return new Response('png', {headers:{'Content-Type':'image/png'}});
  if (path.endsWith('.json')) return Response.json({name:'Mario Run',icons:[]});
  return new Response('<!doctype html><meta name="mario-run-shell" content="13162"><div id="boot">DecompressionStream</div><!--shell:'+url+'-->', {headers:{'Content-Type':'text/html'}});
}
function responseMetadata(response, {redirected=false, url='', type='basic'}={}) {
  const clone=response.clone.bind(response);
  Object.defineProperties(response,{redirected:{value:redirected},url:{value:url},type:{value:type},clone:{value:()=>responseMetadata(clone(),{redirected,url,type})}});
  return response;
}
// WebKit navigation constraint, simulated explicitly rather than claiming that
// the Node runtime is a physical Safari browser.
function safariNavigation(response) {
  if(response.redirected || ['opaqueredirect','opaque'].includes(response.type))throw new Error('Response served by service worker has redirections');
  return response;
}
function worker({ scope = 'https://mario.example.test/mario-run/', storage = new Map(), network, code=source('service-worker.js') } = {}) {
  const handlers = new Map(), requests = [], deleted = [];
  const counts = { skipWaiting: 0, claim: 0, globalMatch: 0 };
  let now = 1794050000000;
  let clients = [{ id: 'teacher-tab', url: new URL('index.html', scope).href, type: 'window' }];
  class ClockDate extends Date { static now() { return now; } }
  let fetchImpl = network || (async url => shellResponse(url));
  const absolute = request => new URL(typeof request === 'string' ? request : request.url, scope).href;
  const fetch = async (request, options) => {
    const url = absolute(request); requests.push(url);
    return fetchImpl(url, request, options);
  };
  const open = async name => {
    if (!storage.has(name)) storage.set(name, new Map());
    const entries = storage.get(name);
    return {
      async addAll(list) {
        const resolved = await Promise.all(list.map(async request => {
          const response = await fetch(request);
          if (!response.ok) throw new Error(`addAll failed: ${response.status}`);
          return [absolute(request), response.clone()];
        }));
        for (const [url, response] of resolved) entries.set(url, response);
      },
      async match(request) { return entries.get(absolute(request))?.clone(); },
      async put(request, response) { entries.set(absolute(request), response.clone()); },
      async keys() { return [...entries.keys()].map(url => ({ url, method: 'GET' })); },
      async delete(request) { return entries.delete(absolute(request)); },
    };
  };
  const caches = {
    open,
    async keys() { return [...storage.keys()]; },
    async delete(name) { deleted.push(name); return storage.delete(name); },
    async match(request) {
      counts.globalMatch++;
      for (const entries of storage.values()) {
        const found = entries.get(absolute(request)); if (found) return found.clone();
      }
    },
  };
  const self = {
    registration: { scope }, location: new URL('sw.js', scope),
    clients: { claim: async () => { counts.claim++; }, matchAll: async () => clients },
    skipWaiting: async () => { counts.skipWaiting++; },
    addEventListener(type, handler) {
      const list = handlers.get(type) || []; list.push(handler); handlers.set(type, list);
    },
  };
  const context = vm.createContext({ self, caches, fetch, URL, Request, Response, Headers, console, Promise, Date: ClockDate, crypto: { randomUUID: () => 'synthetic-update-ticket' } });
  vm.runInContext(code, context, { filename: 'actual-service-worker.js' });
  async function dispatch(type, input = {}) {
    let response;
    const waits = [];
    const event = {
      ...input,
      waitUntil(promise) { waits.push(Promise.resolve(promise)); },
      respondWith(promise) { response = Promise.resolve(promise); },
    };
    for (const handler of handlers.get(type) || []) handler(event);
    const result = response ? await response : undefined;
    await Promise.all(waits);
    return result;
  }
  return {
    scope, context, storage, requests, deleted, counts, caches,
    dispatch,
    setNetwork(fn) { fetchImpl = fn; },
    setClients(value) { clients = value; },
    advance(ms) { now += ms; },
    async message(data, client = clients[0]) {
      const replies = [];
      await dispatch('message', { data, source: client, ports: [{ postMessage: value => replies.push(plain(value)) }] });
      return replies;
    },
    request(url, mode = 'same-origin', method = 'GET') {
      return { url: new URL(url, scope).href, method, mode };
    },
    async cached(url, name) {
      if (name) return (await open(name)).match(url);
      const matches = [];
      for (const [key, entries] of storage) if (entries.has(absolute(url))) matches.push({ key, text: await entries.get(absolute(url)).clone().text() });
      return matches;
    },
  };
}

test('worker precaches the complete shell without activating an update automatically', async () => {
  const w = worker();
  await w.dispatch('install');
  assert.equal(w.counts.skipWaiting, 0);
  assert.equal(w.storage.size, 1);
  const entries = [...w.storage.values()][0];
  assert.equal(entries.size, 10);
  for (const file of ['index.html', 'manifest.json', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png']) {
    assert.ok(entries.has(new URL(file, w.scope).href), file);
  }
  assert.equal([...entries.keys()].filter(url => /app-part-[123]\.gz\?/.test(url)).length, 3);
  await w.dispatch('activate');
  assert.equal(w.counts.claim, 1);
  assert.equal(w.counts.skipWaiting, 0);
});

test('a failed new precache preserves the previous complete legacy cache', async () => {
  const old = new Map([['https://mario.example.test/mario-run/index.html', new Response('legacy offline shell')]]);
  const storage = new Map([['mario-run-v131-57', old]]);
  const w = worker({ storage, network: async url => url.includes('app-part-2.gz') ? new Response('missing',{status:503}) : shellResponse(url) });
  await assert.rejects(w.dispatch('install'), /503|cache|fetch|precache|précache|UNSAFE_APP_SHELL/i);
  assert.equal(await old.get('https://mario.example.test/mario-run/index.html').clone().text(), 'legacy offline shell');
  assert.ok(storage.has('mario-run-v131-57'));
  assert.equal(w.counts.skipWaiting, 0);
  assert.equal(w.counts.claim, 0);
});

for (const outage of ['HTTP 503', 'network rejection']) {
  test(`navigation uses its cached application for ${outage}`, async () => {
    const w = worker(); await w.dispatch('install'); await w.dispatch('activate');
    w.setNetwork(async () => {
      if (outage === 'network rejection') throw new Error('offline');
      return new Response('unavailable', { status: 503 });
    });
    const response = await w.dispatch('fetch', { request: w.request('./', 'navigate') });
    assert.equal(response.status, 200);
    assert.match(await response.text(), /shell:/);
    assert.equal(w.counts.globalMatch, 0, 'Fallback belongs to this worker cache rather than every cache on the origin.');
  });
}

test('an absent offline shell produces a defined error response', async () => {
  const w = worker({ network: async () => { throw new Error('offline'); } });
  const response = await w.dispatch('fetch', { request: w.request('./', 'navigate') });
  assert.ok(response instanceof Response);
  assert.ok(response.type === 'error' || response.status >= 400);
});

test('cached resources are selected from the current cache, ignoring an unrelated stale match', async () => {
  const url = 'https://mario.example.test/mario-run/app-part-1.gz?v=13162points1';
  const storage = new Map([['unrelated-site-cache', new Map([[url, new Response('stale unrelated bytes')]])]]);
  const w = worker({ storage }); await w.dispatch('install'); await w.dispatch('activate');
  const actual = [...w.storage.values()].flatMap(entries => [...entries.keys()]).find(key => /app-part-1\.gz/.test(key) && !key.includes('unrelated'));
  const currentUrl = w.requests.find(key => /app-part-1\.gz/.test(key));
  storage.get('unrelated-site-cache').set(currentUrl, new Response('stale unrelated bytes'));
  w.setNetwork(async () => { throw new Error('offline'); });
  const response = await w.dispatch('fetch', { request: w.request(currentUrl) });
  assert.deepEqual([...new Uint8Array(await response.arrayBuffer())],[31,139,8,0]);
  assert.equal(w.counts.globalMatch, 0);
  assert.ok(actual);
  assert.ok(storage.has('unrelated-site-cache'));
});

test('activating one application path keeps the offline cache of another path intact', async () => {
  const storage = new Map();
  const a = worker({ scope: 'https://mario.example.test/teacher-a/', storage });
  await a.dispatch('install'); await a.dispatch('activate');
  const namesA = [...storage.keys()];
  const b = worker({ scope: 'https://mario.example.test/teacher-b/', storage });
  await b.dispatch('install'); await b.dispatch('activate');
  assert.ok(namesA.every(name => storage.has(name)));
  assert.equal(storage.size, 2, 'The scope pathname contributes to the cache namespace.');
  a.setNetwork(async () => { throw new Error('offline'); });
  const response = await a.dispatch('fetch', { request: a.request('./', 'navigate') });
  assert.equal(response.status, 200);
  assert.match(await response.text(), /teacher-a/);
});

test('the worker ignores unrelated origins, application paths and non-GET requests', async () => {
  const w = worker(); await w.dispatch('install');
  const before = w.requests.length;
  for (const request of [w.request('https://another.example.test/file'), w.request('/another-app/index.html'), w.request('./index.html', 'same-origin', 'POST')]) {
    assert.equal(await w.dispatch('fetch', { request }), undefined);
  }
  assert.equal(w.requests.length, before);
});

test('worker activation requires preparation, explicit confirmation and a one-use token', async () => {
  const w = worker(); await w.dispatch('install');
  for (const data of [{ type: 'SKIP_WAITING' }, { type: 'SKIP_WAITING', confirmed: true }, { type: 'SKIP_WAITING', confirmed: true, token: 'unknown' }]) {
    await w.message(data);
    assert.equal(w.counts.skipWaiting, 0);
  }
  const prepared = await w.message({ type: 'PREPARE_UPDATE', confirmed: true });
  assert.equal(prepared.length, 1);
  assert.equal(prepared[0].ok, true);
  assert.equal(typeof prepared[0].token, 'string');
  assert.ok(prepared[0].token.length > 0);
  await w.message({ type: 'SKIP_WAITING', confirmed: false, token: prepared[0].token });
  assert.equal(w.counts.skipWaiting, 0);
  await w.message({ type: 'SKIP_WAITING', confirmed: true, token: prepared[0].token });
  assert.equal(w.counts.skipWaiting, 1);
  await w.message({ type: 'SKIP_WAITING', confirmed: true, token: prepared[0].token });
  assert.equal(w.counts.skipWaiting, 1, 'An already consumed activation token cannot be reused.');
});

test('activation tokens expire and belong to the client that prepared them', async () => {
  const expired = worker(); await expired.dispatch('install');
  const first = (await expired.message({ type: 'PREPARE_UPDATE', confirmed: true }))[0];
  expired.advance(30001);
  await expired.message({ type: 'SKIP_WAITING', confirmed: true, token: first.token });
  assert.equal(expired.counts.skipWaiting, 0);

  const another = worker(); await another.dispatch('install');
  const original = (await another.message({ type: 'PREPARE_UPDATE', confirmed: true }))[0];
  another.setClients([{ id: 'different-tab', url: new URL('index.html', another.scope).href, type: 'window' }]);
  await another.message({ type: 'SKIP_WAITING', confirmed: true, token: original.token });
  assert.equal(another.counts.skipWaiting, 0);
});

test('preparation and activation both refuse another open window in the same application scope', async () => {
  const w = worker(); await w.dispatch('install');
  const first = { id: 'teacher-tab', url: new URL('index.html', w.scope).href, type: 'window' };
  const second = { id: 'second-tab', url: new URL('./', w.scope).href, type: 'window' };
  w.setClients([first, second]);
  const blocked = await w.message({ type: 'PREPARE_UPDATE', confirmed: true }, first);
  assert.ok(!blocked[0]?.ok);
  assert.equal(w.counts.skipWaiting, 0);

  w.setClients([first]);
  const prepared = (await w.message({ type: 'PREPARE_UPDATE', confirmed: true }, first))[0];
  assert.equal(prepared.ok, true);
  w.setClients([first, second]);
  await w.message({ type: 'SKIP_WAITING', confirmed: true, token: prepared.token }, first);
  assert.equal(w.counts.skipWaiting, 0, 'A tab opened during confirmation must still block the switch.');
});

test('another application path cannot prepare an update or count as this scope second window', async () => {
  const w = worker(); await w.dispatch('install');
  const outside = { id: 'outside', url: 'https://mario.example.test/another-app/', type: 'window' };
  const refused = await w.message({ type: 'PREPARE_UPDATE', confirmed: true }, outside);
  assert.ok(!refused[0]?.ok);
  w.setClients([{ id: 'teacher-tab', url: new URL('index.html', w.scope).href, type: 'window' }, outside]);
  const allowed = (await w.message({ type: 'PREPARE_UPDATE', confirmed: true }))[0];
  assert.equal(allowed.ok, true);
});

test('activation retains previous own and legacy caches for recovery, including another path', async () => {
  const scope = 'https://mario.example.test/mario-run/';
  const ownIndex = new URL('index.html', scope).href, otherIndex = 'https://mario.example.test/another-app/index.html', nestedIndex = new URL('preview/index.html', scope).href;
  const legacy = new Map([[ownIndex, new Response('old own')], [otherIndex, new Response('other app')], [nestedIndex, new Response('nested preview')]]);
  const storage = new Map([['mario-run-v131-57', legacy]]);
  const w = worker({ storage, scope });
  await w.dispatch('install');
  assert.ok(legacy.has(ownIndex), 'Installation alone does not delete the working previous cache.');
  await w.dispatch('activate');
  assert.equal(legacy.has(ownIndex), true, 'Keep the previous working loader until physical validation is complete.');
  assert.equal(await legacy.get(otherIndex).text(), 'other app');
  assert.equal(await legacy.get(nestedIndex).text(), 'nested preview');
  assert.ok(storage.has('mario-run-v131-57'), 'Shared legacy caches remain while another scope still owns entries.');
});

test('cache-readiness replies describe the complete shell and refuse callers outside the scope', async () => {
  const w = worker();
  const before = (await w.message({ type: 'MARIO_RUN_CACHE_STATUS' }))[0];
  assert.equal(before.ok, true); assert.equal(before.ready, false);
  await w.dispatch('install');
  const after = (await w.message({ type: 'MARIO_RUN_CACHE_STATUS' }))[0];
  assert.equal(after.ok, true); assert.equal(after.ready, true); assert.equal(after.scope, w.scope);
  assert.equal((await w.message({ type: 'MARIO_RUN_CACHE_STATUS' }, { url: 'https://mario.example.test/another-app/' })).length, 0);
});

test('a cached error response does not count as a complete shell or permit activation', async () => {
  const w = worker(); await w.dispatch('install');
  const entries = [...w.storage.values()][0];
  entries.set(new URL('index.html', w.scope).href, new Response('cached server error', { status: 503 }));
  const status = (await w.message({ type: 'MARIO_RUN_CACHE_STATUS' }))[0];
  assert.equal(status.ready, false);
  const prepare = (await w.message({ type: 'PREPARE_UPDATE', confirmed: true }))[0];
  assert.equal(prepare.ok, false); assert.equal(prepare.code, 'CACHE_NOT_READY');
  await w.message({ type: 'SKIP_WAITING', confirmed: true, token: 'any-token' });
  await w.dispatch('activate');
  assert.equal(w.counts.skipWaiting, 0); assert.equal(w.counts.claim, 0);
});

function application({ state = { classes: [] }, view = {}, controlled = true, bootHadController, waiting = true, primary = false, write, registrationPromise } = {}) {
  const pageEvents = new Map(), swEvents = new Map(), elements = [], asks = [], messages = [], toasts = [], timers = [], intervals = new Map();
  const counts = { reload: 0, register: 0, update: 0, save: 0, saveUi: 0, write: 0, intervals: 0 };
  const storage = new Map(); let confirmationSerial = 0;
  class Element {
    constructor(tag) { this.tagName = tag.toUpperCase(); this.style = {}; this.listeners = {}; this.children = []; this.removed = false; elements.push(this); }
    setAttribute(name, value) { this[name] = value; }
    set innerHTML(value) { this.html = value; if (value.includes('<button')) this.button = new Element('button'); }
    get innerHTML() { return this.html || ''; }
    querySelector(selector) { return selector === 'button' ? this.button || this.children.find(node => node.tagName === 'BUTTON') : null; }
    addEventListener(type, fn) { this.listeners[type] = fn; }
    appendChild(node) { this.children.push(node); node.parentNode = this; }
    get firstChild() { return this.children[0] || null; }
    insertBefore(node, before) { const index = this.children.indexOf(before); this.children.splice(index < 0 ? this.children.length : index, 0, node); node.parentNode = this; }
    remove() { this.removed = true; if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(node => node !== this); }
  }
  class MessageChannel {
    constructor() {
      const port = () => ({ onmessage: null, closed: false, close() { this.closed = true; } });
      this.port1 = port(); this.port2 = port();
      this.port1.postMessage = data => queueMicrotask(() => { if (!this.port2.closed) this.port2.onmessage?.({ data }); });
      this.port2.postMessage = data => queueMicrotask(() => { if (!this.port1.closed) this.port1.onmessage?.({ data }); });
    }
  }
  const worker = {
    state: 'installed', addEventListener() {},
    postMessage(data, ports) {
      messages.push(plain(data));
      const reply = data.type === 'PREPARE_UPDATE' ? { ok: true, token: 'worker-ticket', cache: 'scoped-cache' } : { ok: true, cache: 'scoped-cache' };
      ports?.[0]?.postMessage(reply);
    },
  };
  const reg = { scope: 'https://mario.example.test/mario-run/', waiting: waiting ? worker : null, installing: null,
    listeners: {}, addEventListener(type, fn) { this.listeners[type] = fn; }, async update() { counts.update++; } };
  const serviceWorker = {
    controller: controlled ? { scriptURL: reg.scope + 'sw.js' } : null,
    addEventListener(type, fn) { const list = swEvents.get(type) || []; list.push(fn); swEvents.set(type, list); },
    async register() { counts.register++; return reg; },
  };
  const globals = {
    console, MessageChannel, Promise, JSON,
    S: state, ui: { tab: 'joueurs', lessonStage: 'prepa', sessionStage: 'hub', ...view },
    storageBootstrapDone: true, primaryDB: primary ? {} : null, STORAGE_AVAILABLE: true, KEY: 'mario-cartes-eps',
    navigator: { onLine: true, serviceWorker },
    location: { protocol: 'https:', hostname: 'mario.example.test', reload() { counts.reload++; } },
    document: { body: new Element('body'), getElementById: id => elements.find(node => node.id === id && !node.removed) || null, createElement: tag => new Element(tag) },
    localStorage: { setItem: (key, value) => storage.set(key, value), getItem: key => storage.get(key) ?? null },
    save: () => { counts.save++; }, saveUi: () => { counts.saveUi++; },
    writePrimaryRecord: async (...args) => { counts.write++; return write ? write(...args) : undefined; },
    toast: message => toasts.push(message),
    ask: (title, body, label, callback) => {
      const serial = ++confirmationSerial;
      globals.ui.sheet = { type: 'confirm' };
      asks.push({ title, body, label, rawCallback: callback, callback: async () => {
        if (serial !== confirmationSerial) return;
        confirmationSerial++; globals.ui.sheet = null; return callback();
      } });
    },
    matchMedia: () => ({ matches: false }),
    addEventListener(type, fn) { const list = pageEvents.get(type) || []; list.push(fn); pageEvents.set(type, list); },
    setInterval(fn, delay) { const id = ++counts.intervals; intervals.set(id, { fn, delay }); return id; },
    clearInterval(id) { intervals.delete(id); },
    setTimeout(fn, delay) { const timer = setTimeout(fn, delay); timer.unref(); timers.push(timer); return timer; },
    clearTimeout,
  };
  globals.window = globals;
  if (typeof bootHadController === 'boolean') globals.MARIO_RUN_BOOT_HAD_CONTROLLER = bootHadController;
  if (registrationPromise) globals.MARIO_RUN_SW_REG_PROMISE = registrationPromise;
  else globals.MARIO_RUN_SW_REG = reg;
  const context = vm.createContext(globals);
  vm.runInContext(source('pwa-updates.js') + '\nglobalThis.auditPwaState = v158PwaUpdateState;', context, { filename: 'actual-pwa-updates.js' });
  return {
    context, state, view: globals.ui, reg, worker, counts, asks, messages, toasts, serviceWorker, intervals,
    pending: context.auditPwaState, info: context.MARIO_RUN_PWA_INFO,
    request: () => context.v158PwaRequestUpdate(),
    async confirm() { assert.ok(asks.length); await asks.at(-1).callback(); },
    cancel() { confirmationSerial++; globals.ui.sheet = null; },
    async emitController() { for (const fn of swEvents.get('controllerchange') || []) await fn(); },
    tickNotice() { for (const timer of [...intervals.values()]) if (timer.delay === 1000) timer.fn(); },
    notice: () => globals.document.getElementById('mario-run-update-notice'),
    close() { timers.forEach(clearTimeout); },
  };
}

test('initial activation and background checks never reload or save an application automatically', async () => {
  const app = application({ controlled: false, waiting: false });
  try {
    app.serviceWorker.controller = { scriptURL: app.reg.scope + 'sw.js' };
    await app.emitController();
    app.context.v158PwaWatchRegistration(app.reg);
    assert.equal(app.counts.reload, 0); assert.equal(app.counts.save, 0);
    assert.equal(app.messages.length, 0); assert.equal(app.info.updateReady, false);
    assert.equal(app.counts.intervals, 1, 'Watching the same registration twice does not duplicate update polling.');
  } finally { app.close(); }
});

test('first-install control acquired during loading is not mistaken for an external update', async () => {
  const app = application({ controlled: true, bootHadController: false, waiting: false });
  try {
    assert.equal(app.pending.hadController, false, 'The loader remembers that this page began without a controller.');
    await app.emitController();
    assert.equal(app.pending.hadController, true);
    assert.equal(app.counts.reload, 0); assert.equal(app.pending.reloadDeferred, false);
    assert.equal(app.info.updateReady, false); assert.equal(app.notice(), null);
    assert.equal(app.counts.save, 0); assert.equal(app.messages.length, 0);
  } finally { app.close(); }
});

test('active drafts, all running timer types and the lesson view postpone updates without changing saved data', () => {
  const cases = [
    [{ classes: [{ draft: { id: 'running-draft', timer: { t0: 123 } } }] }, {}],
    [{ classes: [{ gp: { t0: 123 } }] }, {}],
    [{ classes: [{ warmupState: { t0: 123 } }] }, {}],
    [{ classes: [{ gpProfiles: { teams: { t0: 123 } } }] }, {}],
    [{ classes: [] }, { tab: 'lesson', lessonStage: 'seance', sessionStage: 'courses' }],
    [{ classes: [] }, { tab: 'lesson', lessonStage: 'seance', sessionStage: 'gp' }],
    [{ classes: [] }, { tab: 'lesson', lessonStage: 'seance', sessionStage: 'warmup' }],
  ];
  for (const [state, view] of cases) {
    const before = plain(state), app = application({ state, view });
    try {
      assert.equal(app.context.v158PwaSessionActive(state, app.view), true);
      app.request(); assert.equal(app.asks.length, 0); assert.equal(app.counts.save, 0); assert.equal(app.messages.length, 0);
      assert.equal(app.info.updateReady, true); assert.equal(app.pending.applying, false); assert.deepEqual(plain(state), before);
    } finally { app.close(); }
  }
});

test('a postponed update stays available after finishing the lesson and after cancelling confirmation', async () => {
  const app = application({ state: { classes: [{ draft: { id: 'draft', timer: { t0: 123 } } }] } });
  try {
    app.request(); assert.equal(app.asks.length, 0);
    app.state.classes[0].draft = null;
    app.request(); assert.equal(app.asks.length, 1);
    const cancelled = app.asks[0].callback; app.cancel(); await cancelled();
    assert.equal(app.messages.length, 0); assert.equal(app.info.updateReady, true); assert.equal(app.pending.applying, false);
    app.request(); assert.equal(app.asks.length, 2); await app.confirm();
    assert.equal(app.counts.save, 1);
    assert.deepEqual(app.messages.map(message => message.type), ['PREPARE_UPDATE', 'SKIP_WAITING']);
  } finally { app.close(); }
});

test('a pending update stays out of the lesson, then returns inline after finishing or rerendering', () => {
  const app = application({ state: { classes: [{ draft: { id: 'in-progress', timer: { t0: 123 } } }] } });
  try {
    assert.equal(app.info.updateReady, true); assert.equal(app.notice(), null);
    assert.equal([...app.intervals.values()].filter(timer => timer.delay === 1000).length, 1);
    app.state.classes[0].draft = null; app.tickNotice();
    const first = app.notice(); assert.ok(first);
    assert.match(first.style.cssText, /position:relative/); assert.doesNotMatch(first.style.cssText, /position:fixed/);
    app.tickNotice(); assert.equal(app.notice(), first, 'Unchanged pending state reuses the current notice.');
    first.remove(); app.tickNotice();
    assert.ok(app.notice()); assert.notEqual(app.notice(), first, 'A normal screen rerender does not discard the update.');
    app.view.tab = 'lesson'; app.view.lessonStage = 'seance'; app.view.sessionStage = 'courses'; app.tickNotice();
    assert.equal(app.notice(), null); assert.equal(app.info.updateReady, true);
    app.view.tab = 'bilan'; app.tickNotice(); assert.ok(app.notice());
    app.reg.waiting = null; app.tickNotice();
    assert.equal(app.notice(), null); assert.equal(app.info.updateReady, false);
    assert.equal([...app.intervals.values()].filter(timer => timer.delay === 1000).length, 0);
  } finally { app.close(); }
});

test('explicit update saves first, uses the prepared ticket and reloads only once after controllerchange', async () => {
  const app = application();
  try {
    assert.equal(app.info.updateReady, true); assert.equal(app.counts.reload, 0);
    app.request(); assert.equal(app.messages.length, 0); assert.equal(app.counts.save, 0);
    const callback = app.asks.at(-1).callback; await callback(); await callback();
    assert.equal(app.counts.save, 1); assert.equal(app.counts.saveUi, 1);
    assert.deepEqual(app.messages, [{ type: 'PREPARE_UPDATE', confirmed: true }, { type: 'SKIP_WAITING', confirmed: true, token: 'worker-ticket' }]);
    assert.equal(app.counts.reload, 0);
    await app.emitController(); await app.emitController();
    assert.equal(app.counts.reload, 1);
  } finally { app.close(); }
});

test('a lesson or waiting worker changed during confirmation cannot switch the application', async () => {
  for (const changed of ['lesson', 'worker']) {
    const app = application();
    try {
      app.request();
      if (changed === 'lesson') app.state.classes.push({ draft: { id: 'new-draft', timer: { t0: 123 } } });
      else app.reg.waiting = { ...app.worker };
      await app.confirm();
      assert.equal(app.counts.save, 0); assert.equal(app.messages.length, 0); assert.equal(app.counts.reload, 0);
      assert.equal(app.info.updateReady, true);
    } finally { app.close(); }
  }
});

test('a primary storage failure keeps the update pending without activation or reload', async () => {
  const app = application({ primary: true, write: async () => { throw new Error('IDB write failed'); } });
  try {
    app.request(); await app.confirm();
    assert.equal(app.counts.write, 1); assert.equal(app.messages.length, 0); assert.equal(app.counts.reload, 0);
    assert.equal(app.pending.applying, false); assert.equal(app.info.updateReady, true); assert.ok(app.toasts.length);
  } finally { app.close(); }
});

test('the local fallback must actually retain the saved payload before an update can activate', async () => {
  const app = application();
  try {
    app.context.localStorage.setItem = () => {};
    app.request(); await app.confirm();
    assert.equal(app.messages.length, 0); assert.equal(app.counts.reload, 0);
    assert.equal(app.pending.applying, false); assert.equal(app.info.updateReady, true);
  } finally { app.close(); }
});

test('a lesson started while the save is in flight prevents activation after the save completes', async () => {
  let release;
  const app = application({ primary: true, write: () => new Promise(resolve => { release = resolve; }) });
  try {
    app.request(); const confirming = app.confirm();
    assert.equal(app.counts.write, 1);
    app.state.classes.push({ draft: { id: 'new-during-save', timer: { t0: 123 } } }); release(); await confirming;
    assert.equal(app.messages.length, 0); assert.equal(app.counts.reload, 0);
    assert.equal(app.pending.applying, false); assert.equal(app.info.updateReady, true);
  } finally { app.close(); }
});

test('an external controller switch is deferred, then a safe confirmed retry can reload', async () => {
  const app = application({ waiting: false });
  try {
    await app.emitController();
    assert.equal(app.counts.reload, 0); assert.equal(app.pending.reloadDeferred, true); assert.equal(app.info.updateReady, true);
    app.request(); await app.confirm();
    assert.equal(app.counts.save, 1); assert.equal(app.messages.length, 0); assert.equal(app.counts.reload, 1);
    await app.emitController(); assert.equal(app.counts.reload, 1);
  } finally { app.close(); }
});

test('a deferred loader registration promise is reused instead of registering a second service worker', async () => {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  const app = application({ registrationPromise: promise });
  try {
    assert.equal(app.counts.register, 0); assert.equal(app.counts.update, 0);
    resolve(app.reg); await promise; await Promise.resolve();
    assert.equal(app.counts.register, 0); assert.equal(app.counts.update, 1);
    assert.equal([...app.intervals.values()].filter(timer => timer.delay === 30 * 60 * 1000).length, 1);
    assert.equal([...app.intervals.values()].filter(timer => timer.delay === 1000).length, 1);
    app.context.v158PwaWatchRegistration(app.reg);
    assert.equal(app.counts.update, 1);
    assert.equal([...app.intervals.values()].filter(timer => timer.delay === 30 * 60 * 1000).length, 1);
    assert.equal([...app.intervals.values()].filter(timer => timer.delay === 1000).length, 1);
  } finally { app.close(); }
});

test('an explicitly confirmed update at home preserves paused drafts', async () => {
  const state={ classes:[{ draft:{ id:'paused', timer:{ t0:null,acc:4200 },e:{ pupil:{ cp:[[10,10]] } } } }] };
  const before=plain(state),app=application({state});
  try {
    app.request();assert.equal(app.asks.length,1);await app.confirm();
    assert.deepEqual(plain(state),before);assert.equal(app.counts.save,1);
    assert.deepEqual(app.messages.map(message=>message.type),['PREPARE_UPDATE','SKIP_WAITING']);
  } finally {app.close();}
});

test('the actual homeClasses view permits update after pausing while its previous lesson tab stays selected', async () => {
  const state={classes:[{draft:{id:'paused-at-home',timer:{t0:null,acc:8000}}}]};
  const app=application({state,view:{classHome:true,tab:'lesson',lessonStage:'seance',sessionStage:'courses'}});
  try {
    app.request();assert.equal(app.asks.length,1);await app.confirm();
    assert.equal(app.counts.save,1);assert.equal(state.classes[0].draft.timer.acc,8000);
    assert.deepEqual(app.messages.map(message=>message.type),['PREPARE_UPDATE','SKIP_WAITING']);
    state.classes[0].draft.timer.t0=123;
    assert.equal(app.context.v158PwaSessionActive(state,app.view),true,'A timer still running remains protected even at home.');
  } finally {app.close();}
});

for (const redirected of [true,false]) {
  test(`installation rejects an authentication document even when HTTP succeeds (redirected=${redirected})`, async () => {
    const oldName='mario-run:%2Fmario-run%2F:v131-58', old=new Map([[scopeIndex(),new Response('working previous version')]]);
    const w=worker({storage:new Map([[oldName,old]]),network:async url=>responseMetadata(new Response('<html><title>Sign in</title></html>',{headers:{'Content-Type':'text/html'}}),{redirected,url:redirected?'https://auth.example.test/signin':url})});
    await assert.rejects(w.dispatch('install'),/UNSAFE_APP_SHELL/);
    assert.equal(w.counts.skipWaiting,0); assert.equal(w.counts.claim,0);
    assert.equal(await old.get(scopeIndex()).clone().text(),'working previous version');
    const status=(await w.message({type:'MARIO_RUN_CACHE_STATUS'}))[0];assert.equal(status.ready,false);
  });
}
function scopeIndex(){return 'https://mario.example.test/mario-run/index.html';}

test('canonical precache avoids a potentially redirected ./ and uses redirect=error for every resource',async()=>{
  const options=[];
  const w=worker({network:async(url,request,init)=>{options.push(init);return responseMetadata(shellResponse(url),{url});}});
  await w.dispatch('install');
  assert.ok(!w.requests.includes(w.scope));assert.equal(w.requests.filter(url=>url===scopeIndex()).length,1);
  assert.ok(options.every(init=>init.redirect==='error'&&init.credentials==='same-origin'));
  const entries=[...w.storage.values()][0];
  const alias=entries.get(w.scope);assert.equal(alias.redirected,false);assert.equal(alias.url,'');
});

for(const unsafe of ['redirected','wrong-origin','wrong-path','opaque','opaqueredirect','auth-at-index']){
  test(`cached ${unsafe} cannot become a Safari startup page or authorize an update`,async()=>{
    const w=worker();await w.dispatch('install');
    const entries=[...w.storage.values()][0];
    for(const url of [w.scope,scopeIndex()]){
      const response=unsafe==='auth-at-index'?new Response('<html>Connexion privée</html>',{headers:{'Content-Type':'text/html'}}):shellResponse(url);
      entries.set(url,responseMetadata(response,{redirected:unsafe==='redirected',url:unsafe==='wrong-origin'?'https://auth.example.test/':unsafe==='wrong-path'?new URL('signin',w.scope).href:url,type:['opaque','opaqueredirect'].includes(unsafe)?unsafe:'basic'}));
    }
    w.setNetwork(async()=>{throw Error('offline');});
    const prepared=(await w.message({type:'PREPARE_UPDATE',confirmed:true}))[0];assert.equal(prepared.code,'CACHE_NOT_READY');
    await w.dispatch('activate');assert.equal(w.counts.claim,0);
    const response=safariNavigation(await w.dispatch('fetch',{request:{...w.request('./','navigate'),redirect:'manual'}}));
    assert.equal(response.status,503);assert.match(await response.text(),/Ne supprime pas les données/);
  });
}

test('a validated canonical cache is synthesized without URL history or network encoding for WebKit navigation',async()=>{
  const w=worker();await w.dispatch('install');
  const entries=[...w.storage.values()][0], original=shellResponse(scopeIndex());
  original.headers.set('Content-Encoding','gzip');original.headers.set('Content-Length','123');original.headers.set('Refresh','0; url=/signin');
  entries.set(scopeIndex(),responseMetadata(original,{url:scopeIndex()}));
  w.setNetwork(async()=>{throw Error('offline');});
  const response=safariNavigation(await w.dispatch('fetch',{request:{...w.request('./','navigate'),redirect:'manual'}}));
  assert.equal(response.status,200);assert.equal(response.url,'');assert.equal(response.redirected,false);
  for(const name of ['Content-Encoding','Content-Length','Refresh'])assert.equal(response.headers.get(name),null);
  assert.match(await response.text(),/mario-run-shell/);
});

test('network authentication redirects are neither cached nor returned as navigation responses',async()=>{
  const w=worker({network:async()=>Response.redirect('https://auth.example.test/signin',302)});
  const response=safariNavigation(await w.dispatch('fetch',{request:w.request('./','navigate')}));
  assert.equal(response.status,503);
  assert.equal([...w.storage.values()][0].size,0);
  assert.match(await response.text(),/mario-run-online=1/);
  const networkCount=w.requests.length;
  assert.equal(await w.dispatch('fetch',{request:w.request('./index.html?mario-run-online=1','navigate')}),undefined,'Explicit top-level recovery lets the browser perform real authentication.');
  assert.equal(w.requests.length,networkCount);
});

test('a successful HTTP login page or redirected gzip does not complete the installation',async()=>{
  for(const kind of ['html','redirect']){
    const w=worker({network:async url=>url.endsWith('app-part-2.gz?v=13162points1')?(kind==='html'?new Response('<html>Sign in</html>',{headers:{'Content-Type':'application/gzip'}}):responseMetadata(shellResponse(url),{url,redirected:true})):shellResponse(url)});
    await assert.rejects(w.dispatch('install'),/UNSAFE_APP_SHELL/);
    const ready=(await w.message({type:'MARIO_RUN_CACHE_STATUS'}))[0];assert.equal(ready.ready,false);
    assert.equal(w.counts.skipWaiting,0);
  }
});

test('confirmed activation keeps the old functional cache and serves an offline Safari-safe document',async()=>{
  const name='mario-run:%2Fmario-run%2F:v131-58',previous=new Map([[scopeIndex(),new Response('version 13158')]]);
  const w=worker({storage:new Map([[name,previous]])});await w.dispatch('install');
  assert.equal(w.counts.skipWaiting,0);assert.equal(w.counts.claim,0);
  const prepared=(await w.message({type:'PREPARE_UPDATE',confirmed:true}))[0];
  await w.message({type:'SKIP_WAITING',confirmed:true,token:prepared.token});await w.dispatch('activate');
  assert.equal(w.counts.skipWaiting,1);assert.equal(w.counts.claim,1);assert.equal(w.storage.get(name),previous);
  w.setNetwork(async()=>{throw Error('offline');});
  const response=safariNavigation(await w.dispatch('fetch',{request:w.request('./','navigate')}));assert.equal(response.status,200);
  assert.equal(await previous.get(scopeIndex()).text(),'version 13158');
});

test('unsafe waiting shell leaves the application open after saving, with no activation or reload',async()=>{
  const app=application({state:{classes:[{draft:{timer:{t0:null,acc:7500},e:{p1:{cp:[[3,null,null]]}}}}]}});
  const before=plain(app.state);
  try{
    app.worker.postMessage=(data,ports)=>{app.messages.push(plain(data));ports[0].postMessage({ok:false,code:'CACHE_NOT_READY'});};
    app.request();await app.confirm();
    assert.deepEqual(app.messages.map(m=>m.type),['PREPARE_UPDATE']);assert.equal(app.counts.reload,0);
    assert.equal(app.pending.applying,false);assert.equal(app.info.updateReady,true);assert.deepEqual(plain(app.state),before);
    assert.match(app.toasts.at(-1),/connexion privée/);
  }finally{app.close();}
});

// The pinned RC1 really exhibited this failure path; retain this reproduction
// when the branch moves so the regression cannot silently disappear.
test('original RC1 reproduces the reported Safari failure with a followed same-origin redirect',async()=>{
  const code=require('node:child_process').execFileSync('git',['show','eaf372c732c63c134c19ff209fea3741bc0001e7:sw.js'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']});
  const w=worker({code,network:async url=>responseMetadata(shellResponse(url),{url:scopeIndex(),redirected:true})});
  await w.dispatch('install');
  const response=await w.dispatch('fetch',{request:{...w.request('./','navigate'),redirect:'manual'}});
  assert.equal(response.redirected,true);
  assert.throws(()=>safariNavigation(response),/Response served by service worker has redirections/);
});

test('static-host canonical HTML redirects use an explicitly fetched clean alias without following a redirect',async()=>{
  const requests=[];
  const w=worker({network:async(url,request,options)=>{
    requests.push(url);assert.equal(options.redirect,'error');
    if(url.endsWith('/index.html'))throw new TypeError('Redirect disallowed by fetch');
    return responseMetadata(shellResponse(url),{url});
  }});
  await w.dispatch('install');
  assert.ok(requests.includes(scopeIndex().replace('.html','')));
  const response=safariNavigation(await w.dispatch('fetch',{request:w.request('./','navigate')}));assert.equal(response.url,'');assert.equal(response.status,200);
});

test('all known startup aliases still refuse authentication HTML with successful status',async()=>{
  const w=worker({network:async url=>new Response('<html>Connexion privée</html>',{headers:{'Content-Type':'text/html'}})});
  await assert.rejects(w.dispatch('install'),/UNSAFE_APP_SHELL/);
  const prepared=(await w.message({type:'PREPARE_UPDATE',confirmed:true}))[0];assert.equal(prepared.code,'CACHE_NOT_READY');
  assert.equal(w.counts.skipWaiting,0);
});

test('a directory canonical response is accepted only when it has the matching Mario Run boot marker',async()=>{
  const w=worker({network:async(url,request,options)=>{
    if(/index(?:\.html)?$/.test(url))throw TypeError('Host canonical redirect');
    return responseMetadata(shellResponse(url),{url});
  }});
  await w.dispatch('install');assert.ok(w.requests.includes(w.scope));
  assert.equal((await w.message({type:'MARIO_RUN_CACHE_STATUS'}))[0].ready,true);
});
