/* V131.61 — cache par chemin, activation uniquement après demande confirmée. */
const SCOPE_URL = new URL(self.registration.scope);
const CACHE_PREFIX = 'mario-run:' + encodeURIComponent(SCOPE_URL.pathname) + ':';
const CACHE = CACHE_PREFIX + 'v131-63-stable1';
const APP_SHELL = [
  './', './index.html', './manifest.json',
  './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png',
  './app-part-1.gz?v=13163stable1', './app-part-2.gz?v=13163stable1', './app-part-3.gz?v=13163stable1'
];
const SHELL_URLS = new Set(APP_SHELL.map(name => new URL(name, SCOPE_URL).href));
const INDEX_URL = new URL('./index.html', SCOPE_URL).href;
let preparedUpdate = null;

function ownsScope(url) {
  if (typeof url !== 'string' || !url) return false;
  try { const parsed = new URL(url, SCOPE_URL); return parsed.origin === SCOPE_URL.origin && parsed.pathname.startsWith(SCOPE_URL.pathname); }
  catch (_) { return false; }
}
// Une réponse de fetch peut avoir suivi une authentification, même avec ok=true.
// Ne jamais transformer cette réponse en page de démarrage de l'application.
function trustedResponse(response, expectedURL) {
  return !!response && response.status === 200 && !response.redirected &&
    ['basic','default'].includes(response.type) && (!response.url || response.url === expectedURL);
}
async function validShellResponse(response, expectedURL, isIndex = false) {
  if (!trustedResponse(response, expectedURL)) return false;
  const pathname = new URL(expectedURL).pathname;
  const type = (response.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (isIndex || expectedURL === INDEX_URL || expectedURL === SCOPE_URL.href) {
    if (type !== 'text/html') return false;
    const html = await response.clone().text();
    return html.includes('<meta name="mario-run-shell" content="13163">') &&
      html.includes('id="boot"') && html.includes('DecompressionStream');
  }
  if (/\.gz$/.test(pathname)) {
    if (!['application/gzip','application/x-gzip','application/octet-stream'].includes(type)) return false;
    // Lire seulement l'en-tête compressé, sans décompresser ni recopier les médias.
    const reader = response.clone().body?.getReader();
    if (!reader) return false;
    let prefix = [];
    try {
      while (prefix.length < 3) {
        const {value, done} = await reader.read();
        if (done) break;
        prefix.push(...value.subarray(0, 3 - prefix.length));
      }
    } finally { reader.cancel().catch(() => {}); }
    return prefix[0] === 31 && prefix[1] === 139 && prefix[2] === 8;
  }
  if (/\.png$/.test(pathname)) return type === 'image/png';
  if (/\.json$/.test(pathname)) {
    if (!['application/json','application/manifest+json'].includes(type)) return false;
    try { const manifest = await response.clone().json(); return !!manifest.name && Array.isArray(manifest.icons); }
    catch (_) { return false; }
  }
  return false;
}
function navigationResponse(response) {
  // WebKit refuse une réponse dont la liste d'URL contient une redirection pour
  // une navigation en redirect=manual. Seul un chargeur déjà contrôlé arrive ici.
  const headers = new Headers(response.headers);
  for (const name of ['Content-Encoding','Content-Length','Location','Refresh','Set-Cookie']) headers.delete(name);
  return new Response(response.body, {status:200, headers});
}
async function completeShell() {
  const cache = await caches.open(CACHE);
  for (const name of APP_SHELL) {
    const url = new URL(name, SCOPE_URL).href;
    if (!await validShellResponse(await cache.match(url), url)) return false;
  }
  return true;
}
async function cachedNavigation(cache) {
  for (const url of [INDEX_URL, SCOPE_URL.href]) {
    const response = await cache.match(url);
    if (await validShellResponse(response, url)) return navigationResponse(response);
  }
  return null;
}
async function fetchShell(url) {
  const response = await fetch(url, {redirect:'error', credentials:'same-origin', cache:'no-store'});
  if (!await validShellResponse(response, url)) throw new Error('UNSAFE_APP_SHELL: ' + new URL(url).pathname);
  return response;
}
async function fetchIndex() {
  // Certains hébergeurs statiques redirigent index.html vers une URL sans
  // extension. Essayer explicitement ces seules variantes locales, sans suivre
  // leurs redirections ni accepter une page de connexion comme résultat.
  const candidates = [...new Set([INDEX_URL, INDEX_URL.replace(/\.html$/, ''), SCOPE_URL.href])];
  for (const url of candidates) {
    try {
      const response = await fetch(url, {redirect:'error', credentials:'same-origin', cache:'no-store'});
      if (await validShellResponse(response, url, true)) return navigationResponse(response);
    } catch (_) { /* La navigation de connexion reste réservée au navigateur. */ }
  }
  throw new Error('UNSAFE_APP_SHELL: startup');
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
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Une seule URL canonique : ./ peut rediriger vers index.html ou vers la
    // connexion privée. L'alias ./ ne contient que notre chargeur vérifié.
    const index = await fetchIndex();
    for (const name of APP_SHELL) {
      const url = new URL(name, SCOPE_URL).href;
      const response = (url === INDEX_URL || url === SCOPE_URL.href) ? index.clone() : await fetchShell(url);
      await cache.put(url, response);
    }
    if (!await completeShell()) throw new Error('CACHE_NOT_READY');
    // Aucun skipWaiting automatique ; aucun ancien cache ni aucune donnée supprimés.
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    if (!await completeShell()) return;
    // Garder les caches précédents : une installation/relance ratée ne doit pas
    // supprimer la dernière version utilisable. Aucune migration IndexedDB ici.
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  event.waitUntil(handleUpdateMessage(event).catch(() => replyToMessage(event, {ok:false, code:'UPDATE_UNAVAILABLE'})));
});
function unavailableOffline() {
  const onlineURL = new URL('./index.html?mario-run-online=1', SCOPE_URL).href;
  return new Response(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mario Run — connexion nécessaire</title><body style="font:18px system-ui;padding:24px;line-height:1.6"><h1>Mario Run reste enregistré sur cet appareil</h1><p>Le démarrage hors ligne n’est pas encore prêt. Reconnecte Safari pour terminer l’installation ou la connexion privée.</p><p><a href="${onlineURL}">Ouvrir l’application en ligne</a></p><p>Ne supprime pas les données du site : les classes et brouillons sont conservés.</p></body></html>`, {status:503, headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
}
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !ownsScope(request.url)) return;
  // Action volontaire de secours : laisser Safari effectuer la navigation et
  // l'éventuelle connexion au niveau supérieur. Ce n'est pas un contournement.
  if (request.mode === 'navigate' && new URL(request.url).searchParams.get('mario-run-online') === '1') return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (request.mode === 'navigate') {
      const cached = await cachedNavigation(cache);
      if (cached) return cached;
      try {
        const index = await fetchIndex();
        try { await cache.put(INDEX_URL, index.clone()); } catch (_) { /* Le réseau reste utilisable si le cache est plein. */ }
        return index;
      } catch (_) { return unavailableOffline(); }
    }
    const isShell = SHELL_URLS.has(request.url);
    const cached = await cache.match(request);
    if (isShell && await validShellResponse(cached, request.url)) return cached;
    try {
      const response = isShell ? await fetchShell(request.url) : await fetch(request);
      if (isShell) {
        try { await cache.put(request, response.clone()); } catch (_) { /* La réponse contrôlée reste utilisable en ligne. */ }
      }
      return response || unavailableOffline();
    } catch (_) { return unavailableOffline(); }
  })());
});
