const storageKey = "quinary_theme";
const root = document.documentElement;
const hexColor = /^#[0-9a-f]{6}$/i;

const themeDefaults = {
	correct: "#4e8349",
	present: "#a5890c",
	absent: "#444444",
	bg: "#000000",
	txt: "#eeeeee",
	border: "#666666",
};

function sanitizeTheme(raw) {
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

	return Object.fromEntries(
		Object.entries(raw)
			.filter(([key, value]) => Object.hasOwn(themeDefaults, key) && hexColor.test(value))
			.map(([key, value]) => [key, value.toLowerCase()]),
	);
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

function applyTheme(theme) {
	for (const key of Object.keys(themeDefaults))
		if (theme[key] && theme[key] !== themeDefaults[key]) root.style.setProperty(`--${key}`, theme[key]);
		else root.style.removeProperty(`--${key}`);

	if (isLight(theme.bg ?? themeDefaults.bg)) root.style.colorScheme = "light";
	else root.style.removeProperty("color-scheme");
}

function getTheme() {
	return { ...themeDefaults, ...readTheme() };
}

function setThemeColor(key, value) {
	if (!Object.hasOwn(themeDefaults, key) || !hexColor.test(value)) return;

	const theme = readTheme();
	if (value.toLowerCase() === themeDefaults[key]) delete theme[key];
	else theme[key] = value.toLowerCase();

	writeTheme(theme);
	applyTheme(theme);
}

function replaceTheme(raw) {
	const theme = sanitizeTheme(raw);
	writeTheme(theme);
	applyTheme(theme);
}

function resetTheme() {
	writeTheme({});
	applyTheme({});
}

applyTheme(readTheme());

export { themeDefaults, getTheme, readTheme, setThemeColor, replaceTheme, resetTheme };
