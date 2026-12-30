const LISTS = {
	daily: { file: 'daily-words.json', isDaily: true },
	answers: { file: 'answer-pool.json', ttl: 604800 },
	guesses: { file: 'valid-guesses.json', ttl: 604800 },
};

export async function onRequestGet(context) {
	console.log('fetching') // forcing depoloty
	const url = new URL(context.request.url);
	const type = url.searchParams.get('type');
	const config = LISTS[type];

	if (!config)
		return new Response(JSON.stringify({ error: `Invalid type. Allowed: ${Object.keys(LISTS).join(', ')}` }), {
			status: 400,
			headers: { 'Content-Type': 'application/json' },
		});

	let broswerTtl = config.ttl ?? 0;

	if (config.isDaily) {
		let parsedTtl = parseInt(url.searchParams.get('ttl'), 10);
		broswerTtl = !isNaN(parsedTtl) && parsedTtl > 0 && parsedTtl <= 86400 ? parsedTtl : 86400;
	}

	const cacheUrl = new URL(url.origin + url.pathname);
	cacheUrl.searchParams.set('type', type);

	const cacheKey = new Request(cacheUrl.toString());
	const cache = caches.default;

	let cachedRes = await cache.match(cacheKey);
	if (cachedRes) {
		const headers = new Headers(cachedRes.headers);
		headers.set('Cache-Control', `public, max-age=${broswerTtl}`);
		headers.set('X-Cache-Status', 'HIT');
		return new Response(cachedRes.body, { status: 200, headers });
	}

	try {
		const ghRes = await fetch(`${context.env.WORDS_URL}/${config.file}`, {
			headers: {
				Authorization: `Bearer ${context.env.WORDS_TOKEN}`,
				Accept: 'application/vnd.github.v3.raw',
				'User-Agent': 'Cloudflare-Pages-Function',
			},
		});
		if (!ghRes.ok) throw new Error(`GitHub fetch failed (${ghRes.status})`);
		let data = await ghRes.json();
		if (config.isDaily && (!data || typeof data !== 'object' || Array.isArray(data)))
			throw new Error(`Invalid daily data type, data: ${data}`);
		const body = JSON.stringify(data);
		const edgeTtl = config.isDaily ? 86400 : config.ttl;
		const resToCache = new Response(body, {
			headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${edgeTtl}` },
		});
		context.waitUntil(cache.put(cacheKey, resToCache));

		return new Response(body, {
			headers: {
				'Content-Type': 'application/json',
				'Cache-Control': `public, max-age=${broswerTtl}`,
				'X-Cache-Status': 'MISS'
			}
		})
	} catch (e) {
		return new Response(JSON.stringify({error: e.message}), {
			status: 500, headers: { 'Content-Type': 'application/json' }
		})
	}
}
