// The static builder fingerprints the complete distribution and inserts the shell paths.
const revision = "BUILD_HASH";
const shell = ["PRECACHE_FILES"];
const scope = self.registration.scope;
const prefix = "entyping-studio-" + encodeURIComponent(scope) + "-";
const cacheName = prefix + revision;
const precached = new Set(shell.map((path) => new URL(path, scope).href));

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(cacheName).then((cache) => cache.addAll([...precached])),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith(prefix) && name !== cacheName)
          await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

async function recordedAudio(request) {
  const cache = await caches.open(cacheName);
  const key = request.url;
  // Browsers request media ranges. Cache the complete small sentence recording once
  // so a later replay or seek can be satisfied offline.
  let response = await cache.match(key);
  if (!response) {
    response = await fetch(new Request(key, { credentials: "same-origin" }));
    if (response.status !== 200) return response;
    await cache.put(key, response.clone()).catch(() => {});
  }
  const range = request.headers.get("range");
  if (!range) return response;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(range);
  if (!match || !(match[1] || match[2])) return response;
  const blob = await response.blob();
  const start = match[1]
    ? Number(match[1])
    : Math.max(0, blob.size - Number(match[2]));
  const end =
    match[1] && match[2]
      ? Math.min(blob.size - 1, Number(match[2]))
      : blob.size - 1;
  if (start > end || start >= blob.size)
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": "bytes */" + blob.size },
    });
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      "Accept-Ranges": "bytes",
      "Content-Type": blob.type || "audio/mpeg",
      "Content-Length": String(end - start + 1),
      "Content-Range": "bytes " + start + "-" + end + "/" + blob.size,
    },
  });
}
async function shellResponse(request, key) {
  const cache = await caches.open(cacheName);
  const response = await cache.match(key);
  if (!response) return fetch(request);
  // Static hosts can redirect index.html to / and classic.html to /classic.
  // Navigation requests reject a cached response that carries a redirect chain.
  if (request.mode === "navigate" && response.redirected) {
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(scope)) return;
  const relative = request.url.slice(scope.length);
  if (
    /^content\/jhs1_typing_500\/audio\/item_\d+\.mp3$/.test(
      relative,
    )
  ) {
    event.respondWith(recordedAudio(request));
    return;
  }
  const url = new URL(request.url);
  let key = url.href;
  if (
    request.mode === "navigate" &&
    (url.pathname === new URL(scope).pathname ||
      url.pathname === new URL("index.html", scope).pathname)
  )
    key = new URL("index.html", scope).href;
  if (request.mode === "navigate" && url.pathname === new URL("classic", scope).pathname)
    key = new URL("classic.html", scope).href;
  if (precached.has(key)) event.respondWith(shellResponse(request, key));
});
