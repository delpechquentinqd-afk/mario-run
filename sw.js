/* V131.60 — cache par chemin, activation uniquement après demande confirmée. */
const SCOPE_URL = new URL(self.registration.scope);
const CACHE_PREFIX = 'mario-run:' + encodeURIComponent(SCOPE_URL.pathname) + ':';
const CACHE = CACHE_PREFIX + 'v131-60';
const APP_SHELL = [
  './', './index.html', './manifest.json',
  './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png',
  './app-part-1.gz?v=13160', './app-part-2.gz?v=13160', './app-part-3.gz?v=13160'
];
const SHELL_URLS = new Set(APP_SHELL.map(name => new URL(name, SCOPE_URL).href));
const SHELL_PATHS = new Set(APP_SHELL.map(name => new URL(name, SCOPE_URL).pathname));
const INDEX_URL = new URL('./index.html', SCOPE_URL).href;
let preparedUpdate = null;

function ownsScope(url) {
  if (typeof url !== 'string' || !url) return false;
  try { const parsed = new URL(url, SCOPE_URL); return parsed.origin === SCOPE_URL.origin && parsed.pathname.startsWith(SCOPE_URL.pathname); }
  catch (_) { return false; }
}
async function completeShell() {
  const cache = await caches.open(CACHE);
  const entries = await Promise.all(APP_SHELL.map(name => cache.match(new URL(name, SCOPE_URL).href)));
  return entries.every(response => response?.ok);
}
function replyToMessage(event, value) { event.ports?.[0]?.postMessage(value); }
async function updateClientAllowed(event) {
  const source = event.source;
  if (!source?.id || !ownsScope(source.url)) return 'INVALID_SOURCE';
  const windows = (await self.clients.matchAll({type:'window', includeUncontrolled:true})).filter(client => ownsScope(client.url));
  if (windows.length !== 1 || windows[0].id !== source.id) return 'OTHER_WINDOWS_OPEN';
  return null;
}
async function handleUpdateMessage(event) {
  const data = event.data || {};
  if (data.type === 'MARIO_RUN_CACHE_STATUS') {
    if (!ownsScope(event.source?.url)) return;
    return replyToMessage(event, {ok:true, ready:await completeShell(), cache:CACHE, scope:SCOPE_URL.href});
  }
  if (!['PREPARE_UPDATE','SKIP_WAITING'].includes(data.type)) return;
  if (data.confirmed !== true) return replyToMessage(event, {ok:false, code:'NOT_CONFIRMED'});
  const blocked = await updateClientAllowed(event);
  if (blocked) return replyToMessage(event, {ok:false, code:blocked});
  if (!await completeShell()) return replyToMessage(event, {ok:false, code:'CACHE_NOT_READY'});
  if (data.type === 'PREPARE_UPDATE') {
    const token = self.crypto?.randomUUID?.() || `${Date.now()}:${Math.random()}`;
    preparedUpdate = {clientId:event.source.id, token, expires:Date.now()+30000};
    return replyToMessage(event, {ok:true, token, cache:CACHE});
  }
  const ticket = preparedUpdate;
  if (!ticket || ticket.clientId !== event.source.id || ticket.token !== data.token || Date.now() > ticket.expires) {
    return replyToMessage(event, {ok:false, code:'INVALID_TOKEN'});
  }
  preparedUpdate = null;
  await self.skipWaiting();
  replyToMessage(event, {ok:true, cache:CACHE});
}

self.addEventListener('install', event => {
  // addAll doit réussir avant que le nouveau worker puisse attendre sa validation.
  // Aucun ancien cache n'est supprimé en cas d'échec de l'installation.
  event.waitUntil((async () => { const cache = await caches.open(CACHE); await cache.addAll(APP_SHELL); })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    if (!await completeShell()) return;
    for (const name of await caches.keys()) {
      try {
        if (name.startsWith(CACHE_PREFIX) && name !== CACHE) {
          await caches.delete(name);
        } else if (/^mario-run-v\d+-\d+$/.test(name)) {
          // Les anciens caches étaient partagés par origine. Ne retirer que nos URL.
          const legacy = await caches.open(name);
          for (const request of await legacy.keys()) {
            if (ownsScope(request.url) && SHELL_PATHS.has(new URL(request.url).pathname)) await legacy.delete(request);
          }
          if (!(await legacy.keys()).length) await caches.delete(name);
        }
      } catch (_) { /* Un ancien cache inaccessible ne doit pas bloquer l'activation. */ }
    }
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  event.waitUntil(handleUpdateMessage(event).catch(() => replyToMessage(event, {ok:false, code:'UPDATE_UNAVAILABLE'})));
});
function unavailableOffline() {
  return new Response('Mario Run ne peut pas être chargé. Reconnecte cet appareil pour terminer la mise en cache.', {status:503, headers:{'Content-Type':'text/plain; charset=utf-8'}});
}
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !ownsScope(request.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (request.mode === 'navigate') {
      // Garder le chargeur de la version active jusqu'à la mise à jour explicite.
      const cached = await cache.match(INDEX_URL) || await cache.match(SCOPE_URL.href);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response?.ok) {
          try { await cache.put(INDEX_URL, response.clone()); } catch (_) { /* Le réseau reste utilisable si le cache est plein. */ }
          return response;
        }
        return await cache.match(INDEX_URL) || await cache.match(SCOPE_URL.href) || response || unavailableOffline();
      } catch (_) {
        return await cache.match(INDEX_URL) || await cache.match(SCOPE_URL.href) || unavailableOffline();
      }
    }
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response?.ok && SHELL_URLS.has(request.url)) {
        try { await cache.put(request, response.clone()); } catch (_) { /* Échec de copie : retourner quand même la réponse réseau. */ }
      }
      return response || unavailableOffline();
    } catch (_) { return unavailableOffline(); }
  })());
});
