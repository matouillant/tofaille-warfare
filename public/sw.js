// Cache of Tofaille Warfare. The page itself always comes from the network when there
// is one, so that a new version shows up at once. Everything else has an address that
// changes with its content: once here, it is never asked for again.
const CAVE = "tofaille-1";
const PAGE = new URL("./", self.registration.scope).href;
const bloc = /^(.*\/assets\/.+)-[\w-]{8}(\.\w+)$/;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const n of await caches.keys())
        if (n.startsWith("tofaille-") && n !== CAVE) await caches.delete(n);
      await self.clients.claim();
    })(),
  ),
);
const immuable = (u) =>
  u.origin === self.location.origin &&
  u.href.startsWith(PAGE) &&
  (u.searchParams.has("v") || bloc.test(u.pathname));

async function conforme(r, v) {
  if (!v) return true;
  const h = await crypto.subtle.digest("SHA-256", await r.arrayBuffer());
  return Array.from(new Uint8Array(h), (o) => o.toString(16).padStart(2, "0")).join("").startsWith(v);
}
/** Keeps a file, provided it really is the version asked for, and drops the older ones. */
async function garder(url, r) {
  try {
    if (r.status !== 200 || !(await conforme(r.clone(), url.searchParams.get("v")))) return;
    const c = await caches.open(CAVE);
    await c.put(url.href, r);
    const m = bloc.exec(url.pathname),
      soeurs = [];
    for (const { url: k } of await c.keys()) {
      const u = new URL(k);
      if (u.href === url.href) continue;
      if (u.pathname === url.pathname) await c.delete(k);
      else if (m && !u.search) {
        const n = bloc.exec(u.pathname);
        if (n && n[1] === m[1] && n[2] === m[2]) soeurs.push(k);
      }
    }
    // Pieces of program: a few may share a name, the oldest ones are out of date.
    for (const k of soeurs.slice(0, -2)) await c.delete(k);
  } catch {
    // No room left, or private browsing: the game does without.
  }
}
async function fichier(e, url) {
  const deja = await caches.match(url.href, { cacheName: CAVE });
  if (deja) return deja;
  const r = await fetch(e.request);
  if (r.ok) e.waitUntil(garder(url, r.clone()));
  return r;
}
async function page(e) {
  try {
    const r = await fetch(e.request, { cache: "no-cache" });
    if (r.ok) {
      const copie = r.clone();
      e.waitUntil(caches.open(CAVE).then((c) => c.put(PAGE, copie)).catch(() => {}));
    }
    return r;
  } catch (erreur) {
    const deja = await caches.match(PAGE, { cacheName: CAVE });
    if (deja) return deja;
    throw erreur;
  }
}
self.addEventListener("fetch", (e) => {
  const { method, mode, headers } = e.request;
  if (method !== "GET" || headers.has("range")) return;
  const url = new URL(e.request.url);
  if (mode === "navigate") {
    if (url.origin + url.pathname === PAGE || url.pathname.endsWith("/index.html")) e.respondWith(page(e));
  } else if (immuable(url)) e.respondWith(fichier(e, url));
});
// Files the page had to fetch before this worker was there. The browser still has
// them at hand: nothing is downloaded twice.
self.addEventListener("message", (e) => {
  const urls = Array.isArray(e.data?.urls) ? e.data.urls : [];
  e.waitUntil(
    (async () => {
      const c = await caches.open(CAVE);
      if (!(await c.match(PAGE)))
        await fetch(PAGE).then((r) => r.ok && c.put(PAGE, r)).catch(() => {});
      for (const u of new Set(urls)) {
        const url = new URL(u);
        if (!immuable(url) || (await c.match(url.href))) continue;
        await fetch(url.href).then((r) => garder(url, r)).catch(() => {});
      }
      e.source?.postMessage({ cave: (await c.keys()).length });
    })(),
  );
});
