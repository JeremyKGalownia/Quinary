const xor = (text) => String.fromCharCode(...[...text].map((c) => c.charCodeAt(0) ^ 13));

async function fetchJSON(url, options) {
	const res = await fetch(url, options);
	if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
	return res.json();
}

async function getCached(key, url, version, maxAge = Infinity, obfuscate = false) {
	let cached;

	try {
		cached = JSON.parse(obfuscate ? atob(xor(localStorage.getItem(key))) : localStorage.getItem(key));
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
	const date = new Date().toLocaleDateString("en-CA", {
		timeZone: "America/New_York",
	});

	const [{ value: weekday }, , { value: hour }] = new Intl.DateTimeFormat("en-US", {
		timeZone: "America/New_York",
		weekday: "short",
		hour: "2-digit",
		hourCycle: "h23",
	}).formatToParts(new Date());

	const daysBack =
		["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekday) + (weekday === "Sun" && +hour < 12 ? 7 : 0);

	const updatedFor = new Date(`${date}T00:00:00Z`);
	updatedFor.setUTCDate(updatedFor.getUTCDate() - daysBack);

	const version = updatedFor.toISOString().slice(0, 10);

	const [solutions, guesses, daily] = await Promise.all([
		getCached(
			"valid_solutions",
			"https://cdn.jsdelivr.net/gh/JeremyKGalownia/Wordle-Word-List@main/answer-pool.json",
			version,
		),
		getCached(
			"valid_guesses",
			"https://cdn.jsdelivr.net/gh/JeremyKGalownia/Wordle-Word-List@main/valid-guesses.json",
			version,
		),
		getCached(
			"daily_words",
			"https://cdn.jsdelivr.net/gh/JeremyKGalownia/Wordle-Word-List@main/daily_words.json",
			undefined,
			12 * 60 * 60 * 1000,
			true,
		).catch(() => null),
	]);

	return {
		validSolutions: solutions,
		validGuesses: new Set([...solutions, ...guesses]),
		dailyWord: daily?.[date] ?? null,
	};
})();
