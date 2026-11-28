const xor = (text) => String.fromCharCode(...[...text].map((c) => c.charCodeAt(0) ^ 13));

async function fetchJSON(url, options) {
	const res = await fetch(url, options);
	if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
	return res.json();
}

async function getCached(key, url, version, maxAge = Infinity, obfuscate = false) {
	let cached;

	try {
		const stored = localStorage.getItem(key);
		cached = JSON.parse(obfuscate ? atob(xor(stored)) : stored);
	} catch {}

	const validVersion = cached?.version === version;
	const fresh = Date.now() - (cached?.savedAt ?? 0) < maxAge;

	if (validVersion && cached?.data && fresh) return cached.data;

	try {
		const data = await fetchJSON(url, { cache: "no-cache" });

		try {
			const formatted = JSON.stringify({ version, savedAt: Date.now(), data });
			localStorage.setItem(key, obfuscate ? btoa(xor(formatted)) : formatted);
		} catch {}

		return data;
	} catch (error) {
		if (validVersion && cached?.data) return cached.data;
		throw error;
	}
}

export const wordDataPromise = (async () => {
	const now = new Date();
	const date = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
	const parts = Object.fromEntries(
		new Intl.DateTimeFormat("en-US", {
			timeZone: "America/New_York",
			weekday: "short",
			hour: "2-digit",
			hourCycle: "h23",
		})
			.formatToParts(now)
			.map(({ type, value }) => [type, value]),
	);

	const daysBack =
		["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday) +
		(parts.weekday === "Sun" && +parts.hour < 12 ? 7 : 0);

	const updatedFor = new Date(`${date}T00:00:00Z`);
	updatedFor.setUTCDate(updatedFor.getUTCDate() - daysBack);

	const version = updatedFor.toISOString().slice(0, 10);
	const base = "https://cdn.jsdelivr.net/gh/JeremyKGalownia/Wordle-Word-List@main/";

	const [solutions, guesses, daily] = await Promise.all([
		getCached("valid_solutions", base + "answer-pool.json", version),
		getCached("valid_guesses", base + "valid-guesses.json", version),
		getCached("daily_words", base + "daily_words.json", undefined, 12 * 60 * 60 * 1000, true).catch(() => null),
	]);

	return {
		validSolutions: solutions,
		validGuesses: new Set([...solutions, ...guesses]),
		dailyWord: daily?.[date] ?? null,
	};
})();
