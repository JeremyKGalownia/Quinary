import { xor } from './checker.js';
const loadingCont = document.getElementById('loading-container');
let fetchFailed = false;

function cachingEnabled() {
	try {
		return JSON.parse(localStorage.getItem('quinary_settings'))?.serviceWorker !== false;
	} catch {
		return true;
	}
}

async function getCached(key, url, version, maxAge = Infinity, obfuscate = false, timeoutMs = 7000) {
	const useCache = cachingEnabled();
	let cached;
	let stored = null;

	try {
		stored = useCache ? localStorage.getItem(key) : null;
		if (stored !== null) cached = JSON.parse(obfuscate ? xor(atob(stored)) : stored);
	} catch (error) {
		console.warn(`Cached data for ${key} could not be read: ${error}`);
		try {
			localStorage.removeItem(key);
		} catch {}
	}

	const validVersion = cached?.version === version;
	const fresh = Date.now() - (cached?.savedAt ?? 0) < maxAge;
	if (validVersion && cached?.data && fresh) return cached.data;

	try {
		const res = await fetch(url, { cache: 'default', signal: AbortSignal.timeout(timeoutMs) });

		if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
		const data = await res.json();

		if (useCache) {
			try {
				const formatted = JSON.stringify({ version, savedAt: Date.now(), data });
				localStorage.setItem(key, obfuscate ? btoa(xor(formatted)) : formatted);
			} catch (e) {
				console.warn(`Returned data for ${url} could not be saved: ${e}`);
			}
		}

		return data;
	} catch (error) {
		fetchFailed = true;
		console.warn(`Fetch failed for ${url}: ${error}`);

		if (cached?.data) {
			console.warn('Unable to fetch new data, returning cached data.');
			return cached.data;
		}

		throw error;
	}
}

function setError(text) {
	loadingCont.classList.add('error');
	loadingCont.querySelector('#error-text').textContent = `${text}\nTry hard-refreshing (⇧ + ⌃/⌘ + r).`;
	throw new Error(text);
}

function handleReloads() {
	try {
		if (!fetchFailed) {
			sessionStorage.removeItem('quinary_reloads');
			if (!sessionStorage.getItem('initial_load')) {
				sessionStorage.setItem('initial_load', true);
				location.reload();
			}
			return;
		}
		const reloads = Number(sessionStorage.getItem('quinary_reloads')) || 0;
		if (reloads < 3) {
			sessionStorage.setItem('quinary_reloads', reloads + 1);
			location.reload();
			return new Promise(() => {});
		}
	} catch {}
	if (fetchFailed) setError('Failed to load required content.');
}

const now = new Date();
const date = now.toLocaleDateString('en-CA');
const { weekday, hour } = Object.fromEntries(
	new Intl.DateTimeFormat('en-US', { weekday: 'short', hour: '2-digit', hourCycle: 'h23' })
		.formatToParts(now)
		.map(({ type, value }) => [type, value]),
);

const daysBack =
	['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekday) + (weekday === 'Sun' && +hour < 12 ? 7 : 0);

const updatedFor = new Date(`${date}T00:00:00Z`);
updatedFor.setUTCDate(updatedFor.getUTCDate() - daysBack);

const version = updatedFor.toISOString().slice(0, 10);
const mNight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
const ttlSecs = Math.max(1, Math.floor((mNight - now) / 1000));

// const dailyBase = 'https://cdn.jsdelivr.net/gh/Quinary-Wordle/Quinary-Dailys@main/';
// function readDailyCache() {
//	if (!cachingEnabled()) return {};
//	try {
//		const raw = localStorage.getItem('daily_words');
//		return raw ? JSON.parse(xor(atob(raw))) : {};
//	} catch {
//		try {
//			localStorage.removeItem('daily_words');
//		} catch {}
//		return {};
//	}
// }

// function writeDailyCache(map) {
//	if (!cachingEnabled()) return {};
//	try {
//		localStorage.setItem('daily_words', btoa(xor(JSON.stringify(map))));
//	} catch(e) {
//		console.warn(`Could not save daily_words: ${e}`);
//	}
// }

// const dailys = readDailyCache();

//async function ensureDailyWord(dateKey) {
//	if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey ?? '') || dailys[dateKey]) return dailys[dateKey];
//	const res = await fetch(`${dailyBase}${dateKey}.json`, {
//		cache: 'no-cache',
//		signal: AbortSignal.timeout(7000),
//	});
//	if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
//	const payload = await res.json();
//	const word = typeof payload === 'string' ? payload : payload?.word;
//	if (word) {
//		dailys[dateKey] = word;
//		writeDailyCache(dailys);
//	}
//	return word;
// }

// const requestedDate = new URLSearchParams(location.hash.split('?')[1] ?? '').get('date');
// const datesToLoad = [...new Set([date, requestedDate].filter(Boolean))];

// const [validSolutions, guesses] = await Promise.all([
//	getCached('valid_solutions', `${base}answer-pool.json`, version),
//	getCached('valid_guesses', `${base}valid-guesses.json`, version),
//	...datesToLoad.map((d) =>
//		ensureDailyWord(d).catch((err) => {
//			if (d === date) fetchFailed = true;
//			console.warn(`Failed to load daily word for ${d}: ${err}`);
//		}),
//	),
// ]).finally(handleReloads);

const [validSolutions, guesses, dailys] = await Promise.all([
	getCached('valid_solutions', '/api/words?type=answers', version),
	getCached('valid_guesses', '/api/words?type=guesses', version),
	getCached('daily_words', `/api/words?type=daily&ttl=${ttlSecs}`, date, ttlSecs * 1000, true),
]).finally(handleReloads);

if (!Array.isArray(validSolutions) || !Array.isArray(guesses)) setError('Failed to load word lists.');

export { validSolutions };
export const validGuesses = new Set(guesses);
export const dailyWords = dailys ?? {};
