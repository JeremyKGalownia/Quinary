// I was not about to deal with colors and color confilct and visibiley, so this was mostly claude. Game logic and genreal app was me tho

const storageKey = "quinary_theme";
const root = document.documentElement;
const hexColor = /^#[0-9a-f]{6}$/i;
const lightQuery = matchMedia("(prefers-color-scheme: light)");
const changeHandlers = new Set();
const minContrast = 2.5;

const modes = ["system", "light", "dark"];
const tileKeys = ["correct", "present", "absent"];

const themeDefaults = {
	dark: {
		correct: "#4e8349",
		present: "#a5890c",
		absent: "#444444",
		bg: "#000000",
		txt: "#eeeeee",
		border: "#666666",
	},
	light: {
		correct: "#4f9449",
		present: "#b09530",
		absent: "#787c7e",
		bg: "#ededed",
		txt: "#1a1a1b",
		border: "#b0b3b8",
	},
};

const colorKeys = Object.keys(themeDefaults.dark);

function sanitizeColors(raw) {
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

	return Object.fromEntries(
		Object.entries(raw)
			.filter(([key, value]) => Object.hasOwn(themeDefaults.dark, key) && hexColor.test(value))
			.map(([key, value]) => [key, value.toLowerCase()]),
	);
}

function sanitizeTheme(raw) {
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

	const legacy = sanitizeColors(raw);
	if (Object.keys(legacy).length) {
		const scheme = isLight(legacy.bg ?? themeDefaults.dark.bg) ? "light" : "dark";
		return { mode: scheme, [scheme]: legacy };
	}

	const theme = {};
	if (raw.mode === "light" || raw.mode === "dark") theme.mode = raw.mode;

	for (const scheme of Object.keys(themeDefaults)) {
		const colors = sanitizeColors(raw[scheme]);
		if (Object.keys(colors).length) theme[scheme] = colors;
	}

	return theme;
}

function readTheme() {
	try {
		return sanitizeTheme(JSON.parse(localStorage.getItem(storageKey)));
	} catch {
		return {};
	}
}

function writeTheme(theme) {
	try {
		if (Object.keys(theme).length) localStorage.setItem(storageKey, JSON.stringify(theme));
		else localStorage.removeItem(storageKey);
	} catch {}
}

function isLight(color) {
	const [red, green, blue] = [1, 3, 5].map((index) => parseInt(color.slice(index, index + 2), 16));
	return (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255 > 0.5; // ty calude idk how to dothis myself
}

function luminance(color) {
	const [red, green, blue] = [1, 3, 5].map((index) => {
		const channel = parseInt(color.slice(index, index + 2), 16) / 255;
		return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first, second) {
	const [high, low] = [luminance(first), luminance(second)].sort((a, b) => b - a);
	return (high + 0.05) / (low + 0.05);
}

function readableOn(color, preferred) {
	if (contrast(color, preferred) >= minContrast) return preferred;
	return contrast(color, "#000000") > contrast(color, "#ffffff") ? "#000000" : "#ffffff";
}

function activeScheme(theme) {
	return theme.mode ?? (lightQuery.matches ? "light" : "dark");
}

function resolveTheme(theme) {
	const scheme = activeScheme(theme);
	const custom = theme[scheme] ?? {};
	const palette = isLight(custom.bg ?? themeDefaults[scheme].bg) ? "light" : "dark";
	return { scheme, palette, custom, colors: { ...themeDefaults[palette], ...custom } };
}

function applyTheme(theme) {
	const { palette, custom, colors } = resolveTheme(theme);
	const preferred = palette === "light" ? "#ffffff" : colors.txt;

	root.dataset.theme = palette;

	for (const key of colorKeys)
		if (custom[key] && custom[key] !== themeDefaults[palette][key]) root.style.setProperty(`--${key}`, custom[key]);
		else root.style.removeProperty(`--${key}`);

	for (const key of tileKeys) {
		const readable = readableOn(colors[key], preferred);
		if (readable !== preferred) root.style.setProperty(`--on-${key}`, readable);
		else root.style.removeProperty(`--on-${key}`);
	}

	document.querySelector('meta[name="theme-color"]')?.setAttribute("content", colors.bg);
}

function commit(theme) {
	writeTheme(theme);
	applyTheme(theme);
}

function notify() {
	for (const handler of changeHandlers) handler();
}

function onSchemeChange(handler) {
	changeHandlers.add(handler);
}

function getMode() {
	return readTheme().mode ?? "system";
}

function getScheme() {
	return activeScheme(readTheme());
}

function getTheme() {
	return resolveTheme(readTheme()).colors;
}

function setMode(mode) {
	if (!modes.includes(mode)) return;

	const theme = readTheme();
	if (mode === "system") delete theme.mode;
	else theme.mode = mode;

	commit(theme);
	notify();
}

function setThemeColor(key, value) {
	if (!colorKeys.includes(key) || !hexColor.test(value)) return;

	const theme = readTheme();
	const { scheme, palette } = resolveTheme(theme);
	const colors = { ...theme[scheme] };

	if (value.toLowerCase() === themeDefaults[palette][key]) delete colors[key];
	else colors[key] = value.toLowerCase();

	if (Object.keys(colors).length) theme[scheme] = colors;
	else delete theme[scheme];

	commit(theme);
}

function replaceTheme(raw) {
	commit(sanitizeTheme(raw));
}

function resetColors() {
	const theme = readTheme();
	delete theme[activeScheme(theme)];
	commit(theme);
}

lightQuery.addEventListener("change", () => {
	const theme = readTheme();
	if (theme.mode) return;

	applyTheme(theme);
	notify();
});

applyTheme(readTheme());

export {
	colorKeys,
	getMode,
	getScheme,
	getTheme,
	readTheme,
	setMode,
	setThemeColor,
	replaceTheme,
	resetColors,
	onSchemeChange,
};
