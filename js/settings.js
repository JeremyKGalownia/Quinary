import { setSettings } from "./game.js";
import { colorKeys, getMode, getScheme, getTheme, setMode, setThemeColor, resetColors, onSchemeChange } from "./theme.js";
import { applyWorkerSetting, clearCaches } from "./offline.js";

const rootData = document.documentElement.dataset;
const cacheWords = document.getElementById("cache-words");
const storeHistory = document.getElementById("store-history");
const clearCache = document.getElementById("clear-cache");
const clearHistory = document.getElementById("clear-history");
const clearOfflineCache = document.getElementById("clear-offline-cache");
const storeOfflineCache = document.getElementById("store-offline-cache");
const resetThemeButton = document.getElementById("reset-theme");
const themeNote = document.getElementById("theme-note");
const modeInputs = document.querySelectorAll('input[name="theme-mode"]');
const pickers = Object.fromEntries(colorKeys.map((key) => [key, document.getElementById(`color-${key}`)]));

const cacheKeys = ["valid_solutions", "valid_guesses", "daily_words"];
const historyKeys = ["game_stats"];

function removeKeys(keys) {
	for (const key of keys)
		try {
			localStorage.removeItem(key);
		} catch {}
}

async function clearCachedSw() {
	await clearCaches();
	location.reload();
}

function syncPickers(skip) {
	const theme = getTheme();
	for (const [key, picker] of Object.entries(pickers)) if (picker !== skip) picker.value = theme[key];
}

function refreshSettingsPage() {
	cacheWords.checked = rootData.cacheWords !== "false";
	storeHistory.checked = rootData.storeHistory !== "false";
	storeOfflineCache.checked = rootData.serviceWorker !== "false";

	const mode = getMode();
	for (const input of modeInputs) input.checked = input.value === mode;
	themeNote.textContent = `Using the ${getScheme()} theme. Color changes below are saved for it only.`;

	syncPickers();
}

function setupClearButton(button, action, doneLabel = "Cleared") {
	const label = button.textContent;
	let timeoutId = null;

	function reset() {
		clearTimeout(timeoutId);
		timeoutId = null;
		button.classList.remove("done");
		button.textContent = label;
	}

	button.addEventListener("click", () => {
		reset();
		action();
		button.classList.add("done");
		button.textContent = doneLabel;
		timeoutId = setTimeout(reset, 1500);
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

storeOfflineCache.addEventListener("change", async () => {
	const enabled = storeOfflineCache.checked;
	rootData.serviceWorker = String(enabled);
	setSettings({ serviceWorker: enabled });
	storeOfflineCache.disabled = true;
	try {
		if (await applyWorkerSetting(enabled)) location.reload();
	} finally {
		storeOfflineCache.disabled = false;
	}
});

for (const input of modeInputs) input.addEventListener("change", () => setMode(input.value));

for (const [key, picker] of Object.entries(pickers))
	picker.addEventListener("input", () => {
		setThemeColor(key, picker.value);
		syncPickers(picker);
	});

onSchemeChange(refreshSettingsPage);

setupClearButton(clearCache, () => removeKeys(cacheKeys));
setupClearButton(clearHistory, () => removeKeys(historyKeys));
setupClearButton(clearOfflineCache, () => clearCachedSw(), "Cleared. Reloading...");
setupClearButton(
	resetThemeButton,
	() => {
		resetColors();
		refreshSettingsPage();
	},
	"Reset",
);

export { refreshSettingsPage };
