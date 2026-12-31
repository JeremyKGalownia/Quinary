import './js/theme.js';
import { dailyWords } from './js/data.js';
// import { dailyWords, ensureDailyWord } from './js/data.js';
import { initGame, newGame, stopGame, setSettings } from './js/game.js';
import { displayResults, closeResults } from './js/results.js';
import { showStatistics } from './js/statistics.js';
import { closeOptions } from './js/options.js';
import { refreshSettingsPage } from './js/settings.js';
import './js/transfer.js';
import './js/archive.js';
import { enableWorker, disableWorker } from './js/offline.js';

const rootData = document.documentElement.dataset;
const defaultSettings = {
	showTimer: true,
	speedrun: false,
	hardcore: false,
	movePosition: true,
	storeHistory: true,
	serviceWorker: true,
};
const label = document.getElementById('subname');
let routeQueue = Promise.resolve();
const settings = resolveSettings();
let seed = '';

function isDateKey(value) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return false;
	const date = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function formatShortDate(value) {
	return new Intl.DateTimeFormat('en-US', {
		month: 'short',
		day: 'numeric',
		year: 'numeric',
		timeZone: 'UTC',
	}).format(new Date(`${value}T00:00:00Z`));
}

function readObject(value) {
	try {
		const parsed = JSON.parse(value);
		return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
	} catch {
		return {};
	}
}

function resolveSettings() {
	let savedValue = null;
	try {
		savedValue = localStorage.getItem('quinary_settings');
	} catch {}

	const saved = readObject(savedValue);
	const resolved = { ...defaultSettings };

	for (const [key, defaultValue] of Object.entries(defaultSettings))
		if (typeof saved[key] === typeof defaultValue) resolved[key] = saved[key];

	return resolved;
}

async function handleRoute() {
	const results = document.getElementById('results');
	const shouldFade = results.open;
	const [page, query = ''] = location.hash.slice(2).split('?');
	const params = new URLSearchParams(query);
	const mode = params.get('mode');

	if (
		!['', 'play', 'settings', 'statistics'].includes(page) ||
		(page === 'play' && !['daily', 'infinite'].includes(mode))
	) {
		location.replace(location.pathname + location.search);
		return;
	}
	let restoredRes = null;
	closeOptions();
	if (page !== 'play') rootData.mode = '';
	if (page === 'play') {
		const requestedDate = params.get('date');
		seed = String(params.get('seed') ?? crypto.randomUUID());
		let forcedDate = null;
		rootData.mode = mode;
		if (mode === 'daily' && requestedDate) {
			// const validPastDate = isDateKey(requestedDate) && requestedDate <= new Date().toLocaleDateString('en-CA');
			//if (validPastDate)
			//	try {
			//		await ensureDailyWord(requestedDate);
			//	} catch {}
			// if (
			//	validPastDate &&
			//	typeof dailyWords[requestedDate] === 'string' &&
			//	dailyWords[requestedDate]
			// ) forcedDate = requestedDate;
			// else {
			//	params.delete('date');
			//	const updatedQuery = params.toString();
			//	history.replaceState(null, '', `${location.pathname}${location.search}#/${page}${updatedQuery ? `?${updatedQuery}` : ''}`,);
			// }

			if (
				isDateKey(requestedDate) &&
				requestedDate <= new Date().toLocaleDateString('en-CA') &&
				typeof dailyWords[requestedDate] === 'string' &&
				dailyWords[requestedDate]
			) {
				forcedDate = requestedDate;
			} else {
				params.delete('date');
				const updatedQuery = params.toString();
				history.replaceState(
					null,
					'',
					`${location.pathname}${location.search}#/${page}${updatedQuery ? `?${updatedQuery}` : ''}`,
				);
			}
		}
		label.textContent =
			mode === 'daily'
				? forcedDate && forcedDate !== new Date().toLocaleDateString('en-CA')
					? `Daily - ${formatShortDate(forcedDate)}`
					: 'Daily'
				: 'Infinite';
		restoredRes = await newGame(mode, forcedDate, shouldFade);
	} else if (page === 'statistics') {
		const stopPromise = stopGame(shouldFade);
		label.textContent = 'Statistics';
		rootData.page = page;
		showStatistics();
		closeResults();
		await stopPromise;
	} else if (page === 'settings') {
		const stopPromise = stopGame(shouldFade);
		label.textContent = 'Settings';
		rootData.page = page;
		refreshSettingsPage();
		closeResults();
		await stopPromise;
	} else {
		const stopPromise = stopGame(shouldFade);
		rootData.page = page;
		label.textContent = 'Home';
		closeResults();
		await stopPromise;
	}
	if (restoredRes) displayResults(restoredRes);
	else closeResults();
	rootData.page = page;
}

function scheduleRoute() {
	routeQueue = routeQueue
		.catch(() => {})
		.then(handleRoute)
		.catch((error) => console.error('Route change failed:', error));
	return routeQueue;
}

async function syncWorker() {
	if (!('serviceWorker' in navigator)) return;
	if (settings.serviceWorker) await enableWorker();
	else if ((await navigator.serviceWorker.getRegistrations()).length) await disableWorker();
}

if (document.readyState === 'complete') syncWorker();
else window.addEventListener('load', syncWorker);

document.addEventListener('click', (event) => {
	const link = event.target.closest('a');
	if (
		!link?.hasAttribute('data-link') ||
		link.hasAttribute('data-stat-filter') ||
		event.button !== 0 ||
		event.ctrlKey ||
		event.metaKey ||
		event.shiftKey ||
		event.altKey ||
		link.target === '_blank' ||
		link.hasAttribute('download')
	)
		return;

	const url = new URL(link.href, location.href);
	if (url.origin !== location.origin) return;

	event.preventDefault();
	if (url.pathname !== location.pathname || url.search !== location.search) location.href = url.href;
	else if (url.hash === location.hash) scheduleRoute();
	else location.hash = url.hash;
});

window.addEventListener('hashchange', scheduleRoute);

initGame(seed);
setSettings(settings);
for (const [key, value] of Object.entries(settings)) rootData[key] = String(value);
await scheduleRoute();
rootData.ready = 'true';
