async function fetchJSON(url) {
	const res = await fetch(url);
	if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
	return res.json();
}

async function getCached(key, url, version, optional = false) {
	let cached;
	try {
		cached = JSON.parse(localStorage.getItem(key));
	} catch {}

	if (cached?.version === version) return cached.data;

	try {
		const data = await fetchJSON(url);
		try {
			localStorage.setItem(key, JSON.stringify({ version, data }));
		} catch {}
		return data;
	} catch (error) {
		if (!optional) throw error;
		return null;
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
			"daily_word",
			`https://cdn.jsdelivr.net/gh/JeremyKGalownia/Wordle-Word-List@main/daily_${date}.json`,
			date,
			true,
		),
	]);

	return {
		validSolutions: solutions,
		validGuesses: new Set([...solutions, ...guesses]),
		dailyWord: daily?.word ?? null,
	};
})();
