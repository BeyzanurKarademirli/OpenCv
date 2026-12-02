// Uygulama dosyalarını önbelleğe alır, böylece Yerel Asistan internetsiz de açılır.
// Model dosyalarını WebLLM kendisi ayrıca önbelleğe alır.
const ONBELLEK = "yerel-asistan-v1";
const DOSYALAR = ["./", "index.html", "app.js", "style.css", "manifest.json", "icon.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(ONBELLEK).then((c) => c.addAll(DOSYALAR)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((anahtarlar) => Promise.all(
        anahtarlar.filter((k) => k.startsWith("yerel-asistan-") && k !== ONBELLEK).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);

  // WebLLM kütüphanesi (sürümü sabit): önce önbellek.
  if (url.hostname === "cdn.jsdelivr.net") {
    e.respondWith(caches.open(ONBELLEK).then(async (c) => {
      const kayitli = await c.match(e.request);
      if (kayitli) return kayitli;
      const yanit = await fetch(e.request);
      if (yanit.ok) c.put(e.request, yanit.clone());
      return yanit;
    }));
    return;
  }

  // Uygulama dosyaları: önce ağ (güncellemeler gelsin), internet yoksa önbellek.
  if (url.origin === self.location.origin) {
    e.respondWith(
      fetch(e.request)
        .then((yanit) => {
          if (yanit.ok) caches.open(ONBELLEK).then((c) => c.put(e.request, yanit.clone()));
          return yanit;
        })
        .catch(() => caches.match(e.request, { ignoreSearch: true })),
    );
  }
});
