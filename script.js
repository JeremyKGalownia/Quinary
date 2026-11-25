import { wordDataPromise } from "./data.js";
import { initGame } from "./game.js";

const menu = document.getElementById("menu");
const dailyBtn = document.getElementById("daily");
const casualBtn = document.getElementById("casual");
const validPages = new Set(["daily", "casual"]);

function getPage() {
	const url = location.search.slice(1).split("&", 1)[0];
	return validPages.has(url) ? url : "home";
}

function renderPage() {
	const page = getPage();
	if (!validPages.has(page)) {
		return;
	}
	document.documentElement.dataset.page = page;
}

function navigateTo(url) {
	history.pushState({}, "", url);
	renderPage();
}

dailyBtn.addEventListener("click", () => {
	window.location.href = "?daily";
});

casualBtn.addEventListener("click", () => {
	window.location.href = "?casual";
});

document.addEventListener("click", (event) => {
	const link = event.target.closest?.("[data-link]");
	if (!link) return;

	event.preventDefault();
	navigateTo(link.getAttribute("href"));
});

window.addEventListener("popstate", renderPage);
renderPage();

try {
	const wordData = await wordDataPromise;
	const mode = getPage() === "daily" ? "daily" : "casual";
	await initGame(wordData, mode);
} catch (error) {
	console.error("Could not initialize the game:", error);
	if (menu) menu.classList.remove("hide");
}
