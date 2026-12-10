import "./js/theme.js";
import { dailyWords } from "./js/data.js";
import { initGame, newGame, stopGame, setSettings } from "./js/game.js";
import { displayResults, closeResults } from "./js/results.js";
import { showStatistics } from "./js/statistics.js";
import { closeOptions } from "./js/options.js";
import { refreshSettingsPage } from "./js/settings.js";
import "./js/transfer.js";

const rootData = document.documentElement.dataset;
const defaultSettings = {
	showTimer: true,
	speedrun: false,
	hardcore: false,
	movePosition: true,
	cacheWords: true,
	storeHistory: true,
};
const label = document.getElementById("subname");
let routeQueue = Promise.resolve();

function isDateKey(value) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? "")) return false;
	const date = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function readObject(value) {
	try {
		const parsed = JSON.parse(value);
		return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
	} catch {
		return {};
	}
}

function resolveSettings(configValue) {
	let savedValue = null;
	try {
		savedValue = localStorage.getItem("quinary_settings");
	} catch {}
	const saved = readObject(savedValue);
	const config = readObject(configValue ?? "{}");
	const resolved = { ...defaultSettings };

	for (const source of [saved, config])
		for (const [key, defaultValue] of Object.entries(defaultSettings))
			if (typeof source[key] === typeof defaultValue) resolved[key] = source[key];

	return resolved;
}

async function handleRoute() {
	const results = document.getElementById("results");
	const shouldFade = results.open;
	const [page, query = ""] = location.hash.slice(2).split("?");
	const params = new URLSearchParams(query);
	const mode = params.get("mode");

	if (
		!["", "play", "settings", "statistics"].includes(page) ||
		(page === "play" && !["daily", "infinite"].includes(mode))
	) {
		location.replace(location.pathname + location.search);
		return;
	}
	let restoredRes = null;
	const settings = resolveSettings(params.get("config"));
	closeOptions();
	setSettings(settings);
	for (const [key, value] of Object.entries(settings)) rootData[key] = String(value);
	if (page === "play") {
		const requestedDate = params.get("forceDate");
		let forcedDate = null;
		if (mode === "daily" && requestedDate) {
			if (
				isDateKey(requestedDate) &&
				typeof dailyWords[requestedDate] === "string" &&
				dailyWords[requestedDate]
			) {
				forcedDate = requestedDate;
			} else {
				params.delete("forceDate");
				const updatedQuery = params.toString();
				history.replaceState(
					null,
					"",
					`${location.pathname}${location.search}#/${page}${updatedQuery ? `?${updatedQuery}` : ""}`,
				);
			}
		}
		label.textContent = mode === "daily" ? "Daily" : "Infinite";
		restoredRes = await newGame(mode, forcedDate, shouldFade);
	} else if (page === "statistics") {
		const stopPromise = stopGame(shouldFade);
		label.textContent = "Statistics";
		rootData.page = page;
		showStatistics();
		closeResults();
		await stopPromise;
	} else if (page === "settings") {
		const stopPromise = stopGame(shouldFade);
		label.textContent = "Settings";
		rootData.page = page;
		refreshSettingsPage();
		closeResults();
		await stopPromise;
	} else {
		const stopPromise = stopGame(shouldFade);
		rootData.page = page;
		label.textContent = "Home";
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
		.catch((error) => console.error("Route change failed:", error));
	return routeQueue;
}

if ("serviceWorker" in navigator) {
	const registerWorker = () => navigator.serviceWorker.register("./sw.js");
	if (document.readyState === "complete") registerWorker();
	else window.addEventListener("load", registerWorker);
}

document.addEventListener("click", (event) => {
	const link = event.target.closest("a");
	if (
		!link?.hasAttribute("data-link") ||
		link.hasAttribute("data-stat-filter") ||
		event.button !== 0 ||
		event.ctrlKey ||
		event.metaKey ||
		event.shiftKey ||
		event.altKey ||
		link.target === "_blank" ||
		link.hasAttribute("download")
	)
		return;

	const url = new URL(link.href, location.href);
	if (url.origin !== location.origin) return;

	event.preventDefault();
	if (url.pathname !== location.pathname || url.search !== location.search) location.href = url.href;
	else if (url.hash === location.hash) scheduleRoute();
	else location.hash = url.hash;
});

window.addEventListener("hashchange", scheduleRoute);
initGame();
await scheduleRoute();
rootData.ready = "true";
