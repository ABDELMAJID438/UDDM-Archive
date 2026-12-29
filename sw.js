const CACHE_NAME = "uddm-archive-v6";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest"
];

// INSTALLATION
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      await cache.addAll(CORE_ASSETS);

      const optionalAssets = [
        "./icon-192.png",
        "./icon-512.png",
        "./og-banner.png"
      ];

      await Promise.allSettled(
        optionalAssets.map(async (asset) => {
          try {
            const response = await fetch(asset);

            if (response.ok) {
              await cache.put(asset, response);
            }
          } catch (error) {
            console.warn("Fichier facultatif indisponible :", asset);
          }
        })
      );

      await self.skipWaiting();
    })()
  );
});

// ACTIVATION ET NETTOYAGE
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(
            (key) =>
              key.startsWith("uddm-archive-") &&
              key !== CACHE_NAME
          )
          .map((key) => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

// GESTION DES REQUÊTES
self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Ne pas intercepter Firebase ou les services externes.
  if (url.origin !== self.location.origin) return;

  // PAGE PRINCIPALE : réseau prioritaire.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);

          if (response.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put("./index.html", response.clone());
          }

          return response;
        } catch (error) {
          return (
            await caches.match("./index.html")
          ) || new Response(
            "Connexion indisponible.",
            {
              status: 503,
              headers: {
                "Content-Type": "text/plain; charset=utf-8"
              }
            }
          );
        }
      })()
    );

    return;
  }

  // FICHIERS LOCAUX : cache prioritaire.
  event.respondWith(
    (async () => {
      const cached = await caches.match(request);

      if (cached) return cached;

      try {
        const response = await fetch(request);

        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }

        return response;
      } catch (error) {
        return new Response("Fichier indisponible.", {
          status: 503
        });
      }
    })()
  );
});
