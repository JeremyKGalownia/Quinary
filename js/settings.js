import { setSettings } from "./game.js";
import { themeDefaults, getTheme, setThemeColor, resetTheme } from "./theme.js";

const rootData = document.documentElement.dataset;
const cacheWords = document.getElementById("cache-words");
const storeHistory = document.getElementById("store-history");
const clearCache = document.getElementById("clear-cache");
const clearHistory = document.getElementById("clear-history");
const resetThemeButton = document.getElementById("reset-theme");
const pickers = Object.fromEntries(
	Object.keys(themeDefaults).map((key) => [key, document.getElementById(`color-${key}`)]),
);

const cacheKeys = ["valid_solutions", "valid_guesses", "daily_words"];
const historyKeys = ["game_stats"];

function removeKeys(keys) {
	for (const key of keys)
		try {
			localStorage.removeItem(key);
		} catch {}
}

function refreshSettingsPage() {
	cacheWords.checked = rootData.cacheWords !== "false";
	storeHistory.checked = rootData.storeHistory !== "false";

	const theme = getTheme();
	for (const [key, picker] of Object.entries(pickers)) picker.value = theme[key];
}

function setupClearButton(button, action, doneLabel = "Cleared") {
	const label = button.textContent;
	let timeoutId = null;

	function reset() {
		clearTimeout(timeoutId);
		timeoutId = null;
		button.classList.remove("armed", "done");
		button.textContent = label;
	}

	button.addEventListener("click", () => {
		if (button.classList.contains("armed")) {
			reset();
			action();
			button.classList.add("done");
			button.textContent = doneLabel;
			timeoutId = setTimeout(reset, 1500);
			return;
		}

		reset();
		button.classList.add("armed");
		button.textContent = "Tap again to confirm";
		timeoutId = setTimeout(reset, 3000);
	});

	button.addEventListener("blur", reset);
}

cacheWords.addEventListener("change", () => {
	rootData.cacheWords = String(cacheWords.checked);
	setSettings({ cacheWords: cacheWords.checked });
	if (!cacheWords.checked) removeKeys(cacheKeys);
});

storeHistory.addEventListener("change", () => {
	rootData.storeHistory = String(storeHistory.checked);
	setSettings({ storeHistory: storeHistory.checked });
});

for (const [key, picker] of Object.entries(pickers))
	picker.addEventListener("input", () => setThemeColor(key, picker.value));

setupClearButton(clearCache, () => removeKeys(cacheKeys));
setupClearButton(clearHistory, () => removeKeys(historyKeys));
setupClearButton(
	resetThemeButton,
	() => {
		resetTheme();
		refreshSettingsPage();
	},
	"Reset",
);

export { refreshSettingsPage };
