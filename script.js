import { wordDataPromise } from "./data.js";
import { initGame, pauseGame, startNewGame, setHardcore } from "./game.js";
import { showStatistics } from "./statistics.js";

const root = document.documentElement;
const name = document.getElementById("name");
const optionsButton = document.getElementById("options-button");
const optionsPanel = document.getElementById("options-panel");
const closeOptions = document.getElementById("close-options");
const showTimerOption = document.getElementById("show-timer");
const speedrunOption = document.getElementById("speedrun");
const hardcoreOption = document.getElementById("hardcore");

const resultsPanel = document.getElementById("results-panel");
const resultsTitle = document.getElementById("results-title");
const resultsSubtitle = document.getElementById("results-subtitle");
const resultsWord = document.getElementById("results-word");
const resultsDictionary = document.getElementById("results-dictionary");
const resultsTotal = document.getElementById("result-total");
const resultsAverage = document.getElementById("result-average");
const resultsFastest = document.getElementById("result-fastest");
const resultsSlowest = document.getElementById("result-slowest");
const resultsFirst = document.getElementById("result-first");
const resultsGuesses = document.getElementById("result-guesses");
const resultsLetters = document.getElementById("result-letters");
const resultsMode = document.getElementById("result-mode");
const resultsCopy = document.getElementById("results-copy");
const resultsNext = document.getElementById("results-next");
const resultsHome = document.getElementById("results-home");
const validPages = ["daily", "infinite", "statistics"];
let navigating = false;
let currentCopyText = "";
let copyFeedbackTimeout;
let currentResultsMode = "daily";
let resultsActionBusy = false;

function getRoute(href) {
	const url = new URL(href, location.href);
	const page = validPages.find((page) => url.searchParams.has(page)) ?? "home";

	let speedrun = localStorage.getItem("speedrun") === "true";
	if (url.searchParams.has("speedrun")) {
		speedrun = true;
		localStorage.setItem("speedrun", "true");
	} else if (url.searchParams.has("nospeedrun")) {
		speedrun = false;
		localStorage.setItem("speedrun", "false");
	}

	speedrun = ["daily", "infinite"].includes(page) && speedrun;
	url.search = page === "home" ? "" : `?${page}${speedrun ? "&speedrun" : ""}`;
	return { url, page, speedrun };
}

function setPageName(page) {
	name.textContent =
		page === "home" ? "Winfinite"
		: page === "daily" ? "Daily"
		: page === "infinite" ? "Infinite"
		: "Statistics";
}

function formatResultTime(ms) {
	if (!Number.isFinite(ms)) return "—";
	const seconds = Math.floor(ms / 1000);
	if (root.dataset.speedrun === "true") {
		return `${seconds}.${String(Math.floor((ms % 1000) / 10)).padStart(2, "0")}`;
	}
	return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function formatGuessTime(ms) {
	return Number.isFinite(ms) ? `${(ms / 1000).toFixed(2)}s` : "—";
}

function formatPuzzleDate(date) {
	if (!date) return "";
	return new Intl.DateTimeFormat("en-US", {
		month: "long",
		day: "numeric",
		year: "numeric",
		timeZone: "UTC",
	}).format(new Date(`${date}T00:00:00Z`));
}

function buildCopyText(stats) {
	const score = stats.won ? `${stats.guesses}/6` : "X/6";
	const pattern = stats.pattern || "";
	const hardcore = stats.hardcore ? "\n\nHardcore" : "";

	if (stats.gameMode === "daily") {
		return `Winfinite Daily — ${formatPuzzleDate(stats.date)}\n${score}\n\n${pattern}${hardcore}`;
	}
	return `Winfinite Infinite\n${stats.word.toUpperCase()} — ${score}\n\n${pattern}${hardcore}`;
}

function showResults(stats) {
	currentResultsMode = stats.gameMode;
	currentCopyText = buildCopyText(stats);
	resultsTitle.textContent = stats.won ? "Excellent!" : "Game over";
	resultsSubtitle.textContent = `${stats.gameMode} completed`;
	resultsWord.textContent = stats.word.toUpperCase();
	resultsDictionary.href = `https://www.merriam-webster.com/dictionary/${encodeURIComponent(stats.word.toLowerCase())}`;
	resultsTotal.textContent = formatResultTime(stats.totalMs);
	resultsAverage.textContent = formatGuessTime(stats.averageGuessMs);
	resultsFastest.textContent = formatGuessTime(stats.fastestGuessMs);
	resultsSlowest.textContent = formatGuessTime(stats.slowestGuessMs);
	resultsFirst.textContent = formatGuessTime(stats.firstGuessMs);
	resultsGuesses.textContent = `${stats.guesses} / 6`;
	resultsLetters.textContent = `${stats.lettersUsed} / 26`;
	resultsMode.textContent = stats.hardcore ? "Hardcore" : "Normal";
	resultsNext.textContent = stats.gameMode === "daily" ? "Play Infinite" : "Play Again";
	resultsCopy.textContent = "Copy Result";
	clearTimeout(copyFeedbackTimeout);

	if (!resultsPanel.open) resultsPanel.showModal();
}

async function copyResult() {
	let copied = false;
	try {
		if (navigator.clipboard?.writeText) {
			await navigator.clipboard.writeText(currentCopyText);
			copied = true;
		}
	} catch {}

	if (!copied) {
		const field = document.createElement("textarea");
		field.value = currentCopyText;
		field.readOnly = true;
		field.style.position = "fixed";
		field.style.opacity = "0";
		field.style.pointerEvents = "none";
		resultsPanel.append(field);
		field.focus();
		field.select();
		try {
			copied = document.execCommand("copy");
		} catch {}
		field.remove();
	}

	resultsCopy.textContent = copied ? "Copied!" : "Copy failed";
	clearTimeout(copyFeedbackTimeout);
	copyFeedbackTimeout = setTimeout(() => {
		resultsCopy.textContent = "Copy Result";
	}, 1500);
}

document.addEventListener("gamecomplete", (event) => showResults(event.detail));
resultsCopy.addEventListener("click", copyResult);
resultsNext.addEventListener("click", async () => {
	if (resultsActionBusy) return;
	resultsActionBusy = true;
	resultsNext.disabled = true;

	try {
		const started = currentResultsMode === "daily" ? await navigate("?infinite") : await startNewGame();
		if (started) resultsPanel.close();
	} finally {
		resultsActionBusy = false;
		resultsNext.disabled = false;
	}
});
resultsHome.addEventListener("click", async () => {
	if (resultsActionBusy) return;
	resultsActionBusy = true;
	resultsHome.disabled = true;

	try {
		if (await navigate("/")) resultsPanel.close();
	} finally {
		resultsActionBusy = false;
		resultsHome.disabled = false;
	}
});
resultsPanel.addEventListener("cancel", (event) => event.preventDefault());
resultsPanel.addEventListener("close", () => document.activeElement?.blur());

function setSpeedrun(enabled) {
	if (enabled) root.dataset.speedrun = "true";
	else delete root.dataset.speedrun;
	speedrunOption.checked = enabled;
}

function openOptions() {
	showTimerOption.checked = root.dataset.showTimer !== "false";
	speedrunOption.checked = root.dataset.speedrun === "true";
	hardcoreOption.checked = root.dataset.hardcore === "true";
	optionsPanel.showModal();
}

optionsButton.addEventListener("click", openOptions);
closeOptions.addEventListener("click", () => optionsPanel.close());
optionsPanel.addEventListener("close", () => optionsButton.blur());
optionsPanel.addEventListener("click", (event) => {
	if (event.target === optionsPanel) optionsPanel.close();
});

showTimerOption.addEventListener("change", () => {
	root.dataset.showTimer = showTimerOption.checked;
	localStorage.setItem("show_timer", String(showTimerOption.checked));
});

hardcoreOption.addEventListener("change", () => {
	const enabled = hardcoreOption.checked;
	root.dataset.hardcore = String(enabled);
	localStorage.setItem("hardcore", String(enabled));
	setHardcore(enabled);
});

speedrunOption.addEventListener("change", () => {
	const url = new URL(location.href);
	url.searchParams.delete("speedrun");
	url.searchParams.delete("nospeedrun");
	url.searchParams.set(speedrunOption.checked ? "speedrun" : "nospeedrun", "");
	navigate(url.href);
});

async function revealPage() {
	await document.fonts.ready;
	await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
	root.dataset.loaded = "true";
}

async function navigate(href, updateHistory = true) {
	if (navigating) return false;
	const route = getRoute(href);
	const previousUrl = location.href;
	const previousSpeedrun = root.dataset.speedrun === "true";
	const sameRoute = route.page === root.dataset.page && route.speedrun === previousSpeedrun;

	if (sameRoute) {
		if (updateHistory && route.url.href !== location.href) history.pushState({}, "", route.url);
		return true;
	}

	navigating = true;
	root.dataset.navigating = "true";
	if (updateHistory) history.pushState({}, "", route.url);

	try {
		await pauseGame();
		setSpeedrun(route.speedrun);

		if (route.page === "daily" || route.page === "infinite") {
			const wordData = await wordDataPromise;
			await initGame(wordData, route.page, route.speedrun);
		} else if (route.page === "statistics") {
			showStatistics();
		}

		root.dataset.page = route.page;
		setPageName(route.page);
		root.dataset.ready = "true";
		return true;
	} catch (error) {
		setSpeedrun(previousSpeedrun);
		if (updateHistory) history.replaceState(history.state, "", previousUrl);
		console.error("Navigation failed:", error);
		return false;
	} finally {
		root.dataset.navigating = "false";
		navigating = false;
	}
}

document.addEventListener("click", (event) => {
	const link = event.target.closest?.("a[data-link]");
	if (
		!link ||
		event.button !== 0 ||
		event.ctrlKey ||
		event.metaKey ||
		event.shiftKey ||
		event.altKey ||
		link.hasAttribute("download") ||
		(link.target && link.target !== "_self")
	)
		return;

	const destination = new URL(link.href);
	if (destination.origin !== location.origin) return;
	event.preventDefault();
	navigate(destination.href);
});

window.addEventListener("popstate", () => navigate(location.href, false));

const initialRoute = getRoute(location.href);
if (initialRoute.url.href !== location.href) history.replaceState(history.state, "", initialRoute.url);
root.dataset.page = initialRoute.page;
root.dataset.ready = "false";
setPageName(initialRoute.page);
setSpeedrun(initialRoute.speedrun);

if (["daily", "infinite"].includes(initialRoute.page)) {
	wordDataPromise
		.then((wordData) => initGame(wordData, initialRoute.page, initialRoute.speedrun))
		.then(async () => {
			root.dataset.ready = "true";
			await revealPage();
		});
} else {
	if (initialRoute.page === "statistics") showStatistics();
	root.dataset.ready = "true";
	revealPage();
}
