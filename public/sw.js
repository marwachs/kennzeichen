const CACHE = "kennzeichen-v3";
const PRECACHE = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./favicon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./fonts/GL-Nummernschild-Mtl.ttf",
  "./fonts/GL-Nummernschild-Eng.ttf",
  "./fonts/D-DIN.ttf",
  "./fonts/D-DINCondensed.ttf",
  "./fonts/LICENSE.txt",
  "./fonts/D-DIN-OFL.txt",
  "./wappen/BW.svg",
  "./wappen/BY.svg",
  "./wappen/BE.svg",
  "./wappen/BB.svg",
  "./wappen/HB.svg",
  "./wappen/HH.svg",
  "./wappen/HE.svg",
  "./wappen/MV.svg",
  "./wappen/NI.svg",
  "./wappen/NW.svg",
  "./wappen/RP.svg",
  "./wappen/SL.svg",
  "./wappen/SN.svg",
  "./wappen/ST.svg",
  "./wappen/SH.svg",
  "./wappen/TH.svg",
  "./wappen/DE.svg",
  "./wappen/DE-Y.svg",
  "./wappen/SOURCES.md",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      const fetched = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached || caches.match("./index.html"));
      return cached || fetched;
    }),
  );
});
