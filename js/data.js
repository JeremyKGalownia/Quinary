import { xor } from "./checker.js";

function cachingEnabled() {
	try {
		return JSON.parse(localStorage.getItem("quinary_settings"))?.cacheWords !== false;
	} catch {
		return true;
	}
}

async function getCached(key, url, version, maxAge = Infinity, obfuscate = false) {
	const useCache = cachingEnabled();
	let cached;
	let stored = null;

	try {
		stored = useCache ? localStorage.getItem(key) : null;
		if (stored !== null) cached = JSON.parse(obfuscate ? xor(atob(stored)) : stored);
	} catch (error) {
		console.warn(`Cached data for "${key}" could not be read: ${error}`);
		try {
			localStorage.removeItem(key);
		} catch {}
	}

	const validVersion = cached?.version === version;
	const fresh = Date.now() - (cached?.savedAt ?? 0) < maxAge;

	if (validVersion && cached?.data && fresh) return cached.data;

	try {
		const res = await fetch(url, { cache: "no-cache" });
		if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
		const data = await res.json();

		if (useCache)
			try {
				const formatted = JSON.stringify({ version, savedAt: Date.now(), data });
				localStorage.setItem(key, obfuscate ? btoa(xor(formatted)) : formatted);
			} catch (e) {
				console.warn(`Returned data for "${url}" could not be saved: ${e}`);
			}

		return data;
	} catch (error) {
		if (cached?.data) {
			console.warn("Unable to fetch new data, returning cached data.");
			return cached.data;
		}
		throw error;
	}
}

const now = new Date();
const date = now.toLocaleDateString("en-CA");
const { weekday, hour } = Object.fromEntries(
	new Intl.DateTimeFormat("en-US", {
		weekday: "short",
		hour: "2-digit",
		hourCycle: "h23",
	})
		.formatToParts(now)
		.map(({ type, value }) => [type, value]),
);

const daysBack =
	["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekday) + (weekday === "Sun" && +hour < 12 ? 7 : 0);

const updatedFor = new Date(`${date}T00:00:00Z`);
updatedFor.setUTCDate(updatedFor.getUTCDate() - daysBack);

const version = updatedFor.toISOString().slice(0, 10);
const base = "https://cdn.jsdelivr.net/gh/JeremyKGalownia/Wordle-Word-List@main/";

const [solutions, guesses, dailys] = await Promise.all([
	getCached("valid_solutions", `${base}answer-pool.json`, version),
	getCached("valid_guesses", `${base}valid-guesses.json`, version),
	getCached("daily_words", `${base}daily_words.json`, undefined, 12 * 60 * 60 * 1000, true),
]);

if (!Array.isArray(solutions) || !Array.isArray(guesses)) throw new Error("Failed to load word lists.");

export const validSolutions = solutions;
export const validGuesses = new Set([...solutions, ...guesses]);
export const dailyWords = dailys ?? {};
