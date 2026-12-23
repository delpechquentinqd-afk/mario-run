const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { gzipSync } = require('node:zlib');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const scope = 'https://mario.example.test/mario-run/';
const cacheName = `mario-run:${encodeURIComponent('/mario-run/')}:v131-62-stable1`;
const names = [1, 2, 3].map(i => new URL(`app-part-${i}.gz?v=13162stable1`, scope).href);
const gzipResponse = bytes => new Response(bytes,{headers:{'Content-Type':'application/gzip'}});
const documentText = '<!doctype html><html lang="fr"><body>Élève 🏃 · régularité</body></html>';

function compressedParts(text = documentText) {
  const bytes = Buffer.from(text, 'utf8');
  // Both boundaries deliberately bisect a multibyte UTF-8 character. Each gzip
  // holds bytes, never an independently decoded text fragment.
  const first = bytes.indexOf(Buffer.from('É')) + 1;
  const second = bytes.indexOf(Buffer.from('🏃')) + 2;
  return [bytes.subarray(0, first), bytes.subarray(first, second), bytes.subarray(second)].map(bytes => gzipSync(bytes));
}

function boot({ warm = false, install = false, stalledInstall = false, pendingRegistration = false, registrationError = false, noServiceWorker = false,
  responseFor, parts = compressedParts(), cacheScope = scope } = {}) {
  const stored = new Map(), requests = [], cacheReads = [], opened = [], events = [], timers = new Map();
  const calls = { register: 0, open: 0, close: 0, writes: [] };
  let nextTimer = 1, installationFinished = false;
  const absolute = value => new URL(typeof value === 'string' ? value : value.url, scope).href;
  const seed = () => stored.set(cacheName, new Map(names.map((name, i) => [name, gzipResponse(parts[i])])));
  if (warm) seed();
  const caches = {
    async open(name) {
      opened.push(name);
      if (!stored.has(name)) stored.set(name, new Map());
      return {
        async match(request) {
          const key = absolute(request); cacheReads.push([name, key]);
          return stored.get(name).get(key)?.clone();
        },
        async put(request, response) { stored.get(name).set(absolute(request), response.clone()); },
        async keys() { return [...stored.get(name).keys()].map(url => ({ url })); },
      };
    },
    async keys() { return [...stored.keys()]; },
    async match(request) {
      for (const map of stored.values()) {
        const response = map.get(absolute(request)); if (response) return response.clone();
      }
    },
  };
  const listeners = new Map();
  const worker = {
    state: 'installing',
    addEventListener(type, listener) {
      listeners.set(type, listener);
      if (type === 'statechange' && install && !stalledInstall) queueMicrotask(() => {
        if (installationFinished) return;
        installationFinished = true; seed(); worker.state = 'installed';
        registration.installing = null; registration.waiting = worker;
        listener({ target: worker });
      });
    },
    removeEventListener(type) { listeners.delete(type); },
  };
  const registration = {
    scope: cacheScope, installing: install ? worker : null, waiting: null, active: install ? null : { state: 'activated' },
    addEventListener(type, listener) { events.push([type, listener]); }, removeEventListener() {},
  };
  const serviceWorker = {
    controller: install ? null : {},
    async register() {
      calls.register++;
      if (registrationError) throw new Error('Service worker unavailable');
      if (pendingRegistration) return new Promise(() => {});
      return registration;
    },
    ready: Promise.resolve(registration),
    addEventListener(type, listener) { events.push([type, listener]); }, removeEventListener() {},
  };
  const message = { className: '', textContent: '' };
  const document = {
    baseURI: scope,
    getElementById: id => id === 'msg' ? message : null,
    open() { calls.open++; }, write(html) { calls.writes.push(html); }, close() { calls.close++; },
  };
  const window = { location: new URL(scope), document, caches };
  const context = vm.createContext({
    window, document, location: window.location,
    navigator: noServiceWorker ? {} : { serviceWorker }, caches,
    URL, Response, Request, TextDecoder, TextEncoder, Uint8Array, DecompressionStream,
    Promise, console: { warn() {}, error() {}, log() {} },
    setTimeout(callback, delay) { const id = nextTimer++; timers.set(id, { callback, delay }); return id; },
    clearTimeout(id) { timers.delete(id); },
    fetch: async request => {
      const url = absolute(request); requests.push(url);
      if (responseFor) return responseFor(url);
      const index = names.indexOf(url);
      return index < 0 ? new Response('missing', { status: 404 }) : gzipResponse(parts[index]);
    },
  });
  const result = vm.runInContext(readFileSync(path.join(root, 'src/boot-loader.js'), 'utf8'), context, { filename: 'actual-boot-loader.js' });
  return { result: Promise.resolve(result), calls, requests, opened, cacheReads, message, context, timers, registration, stored, seed, listeners };
}

function assertLoaded(app, expected = documentText) {
  assert.deepEqual(app.calls.writes, [expected]);
  assert.equal(app.calls.open, 1); assert.equal(app.calls.close, 1);
  assert.equal(app.message.className, '');
}

test('a healthy first installation uses the worker precache without fetching its three gzip files a second time', async () => {
  const app = boot({ install: true });
  await app.result;
  assertLoaded(app);
  assert.equal(app.calls.register, 1);
  assert.deepEqual(app.requests, [], 'The service worker installation supplies all fragments; the loader must not duplicate those network downloads.');
  assert.ok(app.opened.includes(cacheName));
});

test('a warm current cache opens immediately without waiting for an active or installing worker', async () => {
  const app = boot({ warm: true, install: true });
  await app.result;
  assertLoaded(app);
  assert.deepEqual(app.requests, []);
  assert.equal(app.timers.size, 0, 'No unnecessary installation timeout remains after a warm cache boot.');
});

test('a warm current cache does not wait for a network-blocked registration or update search', async () => {
  const app = boot({ warm: true, pendingRegistration: true });
  await app.result;
  assertLoaded(app);
  assert.deepEqual(app.requests, []);
  assert.equal(app.timers.size, 0);
});

test('registration failure falls back to the three ordinary network requests', async () => {
  const app = boot({ registrationError: true });
  await app.result;
  assertLoaded(app);
  assert.deepEqual([...app.requests].sort(), [...names].sort());
});

test('a browser without service workers keeps the legacy network/decompression path', async () => {
  const app = boot({ noServiceWorker: true });
  await app.result;
  assertLoaded(app);
  assert.equal(app.calls.register, 0);
  assert.deepEqual([...app.requests].sort(), [...names].sort());
});

test('an unrelated or old cache cannot supply code to this release', async () => {
  const app = boot({ noServiceWorker: true });
  const obsolete = compressedParts('<html><body>Obsolete code from another PWA</body></html>');
  app.stored.set('mario-run:another-path:v131-57', new Map(names.map((name, i) => [name, gzipResponse(obsolete[i])])));
  await app.result;
  assertLoaded(app);
  assert.deepEqual([...app.requests].sort(), [...names].sort());
  assert.ok(app.cacheReads.every(([name]) => name === cacheName));
});

test('an incomplete or failed current cache response falls back to a complete network document', async () => {
  const app = boot({ warm: true, noServiceWorker: true });
  app.stored.get(cacheName).set(names[1], new Response('cached error', { status: 404 }));
  await app.result;
  assertLoaded(app);
  assert.deepEqual([...app.requests].sort(), [...names].sort());
});

test('an unfinished installation times out within the existing 120-second bound and falls back online', async () => {
  const app = boot({ install: true, stalledInstall: true });
  for (let i = 0; i < 30 && !app.listeners.has('statechange'); i++) await Promise.resolve();
  assert.ok(app.listeners.has('statechange'), 'The loader is waiting for this installation, not spinning a network loop.');
  assert.equal(app.requests.length, 0);
  const timeouts = [...app.timers.values()];
  assert.equal(timeouts.length, 1);
  assert.ok(timeouts[0].delay > 0 && timeouts[0].delay <= 120000);
  // Execute the fake timeout directly: do not add a real delay or change the
  // application clock/bound merely to make the test finish.
  timeouts[0].callback();
  await app.result;
  assertLoaded(app);
  assert.deepEqual([...app.requests].sort(), [...names].sort());
});

test('the compressed bytes are concatenated before decoding characters split across fragment boundaries', async () => {
  const app = boot({ noServiceWorker: true, parts: compressedParts() });
  await app.result;
  assertLoaded(app);
  assert.doesNotMatch(app.calls.writes[0], /\uFFFD/);
});

test('a missing network fragment shows the boot error and never replaces the document with incomplete HTML', async () => {
  const parts = compressedParts();
  const app = boot({ noServiceWorker: true, responseFor: url => {
    const index = names.indexOf(url);
    return index === 1 ? new Response('missing', { status: 404 }) : gzipResponse(parts[index]);
  } });
  await app.result;
  assert.deepEqual(app.calls.writes, []);
  assert.equal(app.calls.open, 0); assert.equal(app.calls.close, 0);
  assert.equal(app.message.className, 'err');
  assert.match(app.message.textContent, /Impossible de charger Mario Run/);
  assert.match(app.message.textContent, /app-part-2\.gz/);
});

function redirectedPart(response,{redirected=true,url='',type='basic'}={}){
  const clone=response.clone.bind(response);
  Object.defineProperties(response,{redirected:{value:redirected},url:{value:url},type:{value:type},clone:{value:()=>redirectedPart(clone(),{redirected,url,type})}});return response;
}
for(const kind of ['redirected','wrong-url','opaque','login-html']){
  test(`the loader refuses a cached ${kind} fragment and safely retries the network`,async()=>{
    const app=boot({warm:true,noServiceWorker:true});
    const response=kind==='login-html'?new Response('<html>Sign in</html>',{headers:{'Content-Type':'application/gzip'}}):gzipResponse(compressedParts()[1]);
    app.stored.get(cacheName).set(names[1],redirectedPart(response,{redirected:kind==='redirected',url:kind==='wrong-url'?'https://auth.example.test/login':names[1],type:kind==='opaque'?'opaque':'basic'}));
    await app.result;assertLoaded(app);assert.deepEqual([...app.requests].sort(),[...names].sort());
  });
}

test('the loader does not inject a redirected network document or touch saved data',async()=>{
  const parts=compressedParts(),app=boot({noServiceWorker:true,responseFor:url=>redirectedPart(gzipResponse(parts[names.indexOf(url)]),{url})});
  await app.result;assert.equal(app.calls.open,0);assert.deepEqual(app.calls.writes,[]);
  assert.match(app.message.textContent,/connexion privée nécessaire/);
});

test('clean RC2 boot ignores V131.58 and earlier RC1 caches without importing or deleting them',async()=>{
 const app=boot({noServiceWorker:true});
 for(const legacy of ['mario-run:%2Fmario-run%2F:v131-58','mario-run:%2Fmario-run%2F:v131-60-nav2'])app.stored.set(legacy,new Map(names.map(name=>[name,gzipResponse(Buffer.from('obsolete'))])));
 await app.result;assertLoaded(app);assert.deepEqual([...app.requests].sort(),[...names].sort());
 assert.ok(app.stored.has('mario-run:%2Fmario-run%2F:v131-58'));assert.ok(app.stored.has('mario-run:%2Fmario-run%2F:v131-60-nav2'));
});
