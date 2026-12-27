const CACHE = "website-cache-v2";
const ALLOWED_ORIGINS = new Set([self.location.origin, "https://cdn.jsdelivr.net"]);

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

	const url = new URL(request.url);
	if (request.method !== "GET" || !ALLOWED_ORIGINS.has(url.origin)) return;

	event.respondWith(
		caches.open(CACHE).then(async (cache) => {
			const cached = await cache.match(request);

			try {
				const response = await fetch(request);
				if (response.ok && (response.type === "basic" || response.type === "cors"))
					try {
						await cache.put(request, response.clone());
					} catch {}
				
				return response;
			} catch {
				return cached || Response.error();
			}
		}),
	);
});
