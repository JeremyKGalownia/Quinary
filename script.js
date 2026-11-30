import { wordDataPromise } from "./data.js";
import { initGame, pauseGame } from "./game.js";

const root = document.documentElement;
const name = document.getElementById("name");
const optionsButton = document.getElementById("options-button");
const optionsPanel = document.getElementById("options-panel");
const closeOptions = document.getElementById("close-options");
const showTimerOption = document.getElementById("show-timer");
const speedrunOption = document.getElementById("speedrun");
const hardcoreOption = document.getElementById("hardcore");
const validPages = ["daily", "infinite"];
let navigating = false;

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

	speedrun = page !== "home" && speedrun;
	url.search = page === "home" ? "" : `?${page}${speedrun ? "&speedrun" : ""}`;

	return { url, page, speedrun };
}

function setPageName(page) {
	name.textContent =
		page === "home" ? "Winfinite"
		: page === "daily" ? "Daily"
		: "Infinite";
}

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
	if (navigating) return;
	const route = getRoute(href);
	const sameRoute = route.page === root.dataset.page && route.speedrun === (root.dataset.speedrun === "true");

	if (sameRoute) {
		if (updateHistory && route.url.href !== location.href) history.pushState({}, "", route.url);
		return;
	}

	navigating = true;
	root.dataset.navigating = "true";
	root.dataset.ready = "false";
	root.dataset.page = route.page;
	setPageName(route.page);

	if (updateHistory) history.pushState({}, "", route.url);
	await pauseGame();
	requestAnimationFrame(() => requestAnimationFrame(() => setSpeedrun(route.speedrun)));
	if (route.page !== "home") {
		const wordData = await wordDataPromise;
		await initGame(wordData, route.page, route.speedrun);
	}

	root.dataset.ready = "true";
	root.dataset.navigating = "false";
	navigating = false;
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
if (initialRoute.url.href !== location.href) {
	history.replaceState(history.state, "", initialRoute.url);
}
root.dataset.page = initialRoute.page;
root.dataset.ready = "false";
setPageName(initialRoute.page);
setSpeedrun(initialRoute.speedrun);

if (initialRoute.page !== "home") {
	wordDataPromise
		.then((wordData) => initGame(wordData, initialRoute.page, initialRoute.speedrun))
		.then(async () => {
			root.dataset.ready = "true";
			await revealPage();
		});
} else {
	revealPage();
}