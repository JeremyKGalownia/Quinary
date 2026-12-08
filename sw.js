// Reluctantly taken from ChatGPT, as I have no knowledge of Service Workers and do not want to spend the time on them (yet)

const CACHE = "website-cache-v2";

self.addEventListener("install", (event) => {
	self.skipWaiting();
	event.waitUntil(caches.open(CACHE));
});

self.addEventListener("activate", (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(
					keys
						.filter((key) => key.startsWith("website-cache-") && key !== CACHE)
						.map((key) => caches.delete(key)),
				),
			)
			.then(() => self.clients.claim()),
	);
});

self.addEventListener("fetch", (event) => {
	const request = event.request;

	if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

	event.respondWith(
		caches.open(CACHE).then(async (cache) => {
			const cached = await cache.match(request);

			try {
				const response = await fetch(request);
				if (response.ok && response.type === "basic") {
					try {
						await cache.put(request, response.clone());
					} catch {}
				}
				return response;
			} catch {
				return cached || Response.error();
			}
		}),
	);
});
