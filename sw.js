// My Equine Clinic – service worker
// Network first: when online you always get the newest pages from GitHub;
// the saved copy is used only when there is no connection.
const CACHE = "vetdesk-v131";
const CORE = ["./", "index.html", "horse-file.html", "manifest.json", "firebase-config.js", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "favicon-32.png"];
// v128: the Firebase program files (and the Excel tool) come from Google / SheetJS, not GitHub. They are kept in this
// cache too, so that with no internet the site can still start, sign you in from the saved login and show your saved data.
const FB = "https://www.gstatic.com/firebasejs/10.12.2/";
const LIBS = [FB + "firebase-app-compat.js", FB + "firebase-auth-compat.js", FB + "firebase-firestore-compat.js"];
const LIB_HOSTS = ["https://www.gstatic.com/firebasejs/", "https://cdn.sheetjs.com/"]; // fixed version numbers in the address → safe to keep

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all([...CORE, ...LIBS].map(u => c.add(u).catch(() => {})))));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  if (LIB_HOSTS.some(h => req.url.startsWith(h))) { // program files: saved copy first, otherwise download and keep it
    e.respondWith(caches.match(req, {ignoreSearch: true}).then(r => r || fetch(req).then(res => {
      if (res && (res.ok || res.type === "opaque")) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res; })));
    return;
  }
  if (new URL(req.url).origin !== location.origin) return; // Firebase database traffic, fonts, other sites: not touched
  e.respondWith(
    fetch(req, {cache: "no-store"}).then(res => {
      if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, {ignoreSearch: true}).then(r => r || caches.match("index.html")))
  );
});

// tap on a notification (e.g. feed & hay store low) → open or focus the site
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "./#feeding";
  e.waitUntil(clients.matchAll({type: "window", includeUncontrolled: true}).then(list => {
    for (const c of list) { if ("focus" in c) { c.navigate && c.navigate(url).catch(() => {}); return c.focus(); } }
    return clients.openWindow ? clients.openWindow(url) : null;
  }));
});
