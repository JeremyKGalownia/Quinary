import { wordDataPromise } from "./data.js";
import { initGame, pauseGame } from "./game.js";

const root = document.documentElement;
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

function setSpeedrun(enabled) {
	if (enabled) root.dataset.speedrun = "true";
	else delete root.dataset.speedrun;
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
setSpeedrun(initialRoute.speedrun);

if (initialRoute.page !== "home") {
	wordDataPromise
		.then((wordData) => initGame(wordData, initialRoute.page, initialRoute.speedrun))
		.then(() => {
			root.dataset.ready = "true";
		});
}
