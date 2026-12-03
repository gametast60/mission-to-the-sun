const allowed = new Set(
  FILES.map((f) => new URL(f, self.registration.scope).href),
);
let updateStatus = {
  type: "UPDATE_PROGRESS",
  revision: CACHE,
  phase: "downloading",
  completed: 0,
  total: FILES.length,
  failed: 0,
};
const clientsInScope = async () =>
  (await self.clients.matchAll({ includeUncontrolled: true })).filter(
    (c) => !c.url || c.url.startsWith(self.registration.scope),
  );
async function report() {
  for (const client of await clientsInScope()) client.postMessage(updateStatus);
}
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE);
        for (const file of FILES) {
          await cache.add(
            new Request(new URL(file, self.registration.scope), {
              cache: "reload",
            }),
          );
          updateStatus.completed++;
          await report();
        }
        updateStatus.phase = "ready";
        await report();
      } catch (error) {
        updateStatus.phase = "failed";
        updateStatus.failed++;
        await report();
        throw error;
      }
    })(),
  ),
);
self.addEventListener("message", (event) => {
  if (["STATUS", "UPDATE_STATUS"].includes(event.data?.type))
    event.waitUntil(
      (async () => {
        const clients = await clientsInScope();
        (event.ports?.[0] || event.source)?.postMessage({
          ...updateStatus,
          clients: clients.length,
        });
      })(),
    );
  // Support the old app's protocol for the first upgrade.
  if (["ACTIVATE", "ACTIVATE_UPDATE"].includes(event.data?.type))
    event.waitUntil(
      (async () => {
        if ((await clientsInScope()).length > 1) return;
        await self.skipWaiting();
      })(),
    );
});
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      const keys = (await caches.keys()).filter((k) => k.startsWith(PREFIX));
      const old = keys.filter((k) => k !== CACHE);
      for (const key of old.slice(0, -1)) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (
    url.origin !== self.location.origin ||
    !url.href.startsWith(self.registration.scope)
  )
    return;
  if (event.request.mode === "navigate") {
    event.respondWith(
      caches
        .open(CACHE)
        .then((c) =>
          c.match(new URL("index.html", self.registration.scope).href),
        ),
    );
    return;
  }
  if (!allowed.has(url.href)) return;
  event.respondWith(
    caches
      .open(CACHE)
      .then(
        async (c) => (await c.match(event.request)) || fetch(event.request),
      ),
  );
});
