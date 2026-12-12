// Most of the stuff in this file was from claude. I do not know or understand how to do any of the unit8array stuff and the like, and don't want to spend the time to learn taht until this project is done
import { checksum } from "./checker.js";
import { exportGameStats, parseGameStats, saveGameStats } from "./stats.js";
import { getSettings, setSettings, exportProgress, importProgress } from "./game.js";
import { readTheme, replaceTheme } from "./theme.js";
import { refreshSettingsPage } from "./settings.js";
import { applyWorkerSetting } from "./offline.js";

const rootData = document.documentElement.dataset;
const field = document.getElementById("transfer-code");
const exportButton = document.getElementById("export-data");
const importButton = document.getElementById("import-data");

const format = "quinary1";
const sizeLimit = 20 * 1024 * 1024;
const codePattern = /^quinary1:(z?):([0-9a-f]{64}):([A-Za-z0-9+/]+={0,2})$/;
const importLabel = importButton.textContent;
const exportLabel = exportButton.textContent;

let pending = null;
let importTimeout = null;
let exportTimeout = null;

function toBase64(bytes) {
	let text = "";
	for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	return btoa(text);
}

function fromBase64(text) {
	return Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
}

async function transform(bytes, stream) {
	const reader = new Blob([bytes]).stream().pipeThrough(stream).getReader();
	const chunks = [];
	let size = 0;

	while (true) {
		const { done, value } = await reader.read();
		if (done) break;

		if ((size += value.length) > sizeLimit) {
			await reader.cancel();
			throw new Error("Too large.");
		}

		chunks.push(value);
	}

	return new Uint8Array(await new Blob(chunks).arrayBuffer());
}

async function buildCode() {
	const payload = {
		app: "quinary",
		version: 1,
		exportedAt: new Date().toISOString(),
		settings: getSettings(),
		theme: readTheme(),
		stats: await exportGameStats(),
		progress: exportProgress(),
	};

	let bytes = new TextEncoder().encode(JSON.stringify(payload));
	let flags = "";

	if (typeof CompressionStream === "function") {
		bytes = await transform(bytes, new CompressionStream("deflate-raw"));
		flags = "z";
	}

	const body = toBase64(bytes.map((byte) => byte ^ 13));
	const check = await checksum(`${flags}:${body}`);
	return `${format}:${flags}:${check}:${body}`;
}

async function readCode(code) {
	const match = codePattern.exec(code.replace(/\s+/g, ""));
	if (!match) throw new Error("Invalid save format.");

	const [, flags, check, body] = match;
	if ((await checksum(`${flags}:${body}`)) !== check) throw new Error("Corrupted or modified code.");

	if (flags === "z" && typeof DecompressionStream !== "function")
		throw new Error("Browser can't read this code.");

	let payload;

	try {
		let bytes = fromBase64(body).map((byte) => byte ^ 13);
		if (flags === "z") bytes = await transform(bytes, new DecompressionStream("deflate-raw"));

		payload = JSON.parse(new TextDecoder().decode(bytes));
	} catch {
		throw new Error("This code couldn't be read.");
	}

	if (!payload || typeof payload !== "object" || payload.app !== "quinary")
		throw new Error("Wrong format.");

	if (payload.version !== 1) throw new Error("Wrong version.");

	const stats = parseGameStats(payload.stats);
	if (!stats) throw new Error("Invalid or blank save.");

	const current = getSettings();
	const imported = payload.settings ?? {};

	const settings = Object.fromEntries(
		Object.keys(current)
			.filter((key) => typeof imported[key] === typeof current[key])
			.map((key) => [key, imported[key]]),
	);

	const progress =
		payload.progress && typeof payload.progress === "object" && !Array.isArray(payload.progress) ?
			payload.progress
		:	undefined;

	return { stats, settings, theme: payload.theme, progress };
}

function resetImport() {
	clearTimeout(importTimeout);
	importTimeout = null;
	pending = null;
	importButton.classList.remove("done", "error", "armed");
	importButton.textContent = importLabel;
}

function showImportError(message = "An error occurred.") {
	importButton.classList.add("error");
	importButton.textContent = message;
	importTimeout = setTimeout(resetImport, 1500);
}

async function applyImport({ stats, settings, theme, progress }) {
	await saveGameStats(stats);
	if (progress) importProgress(progress);
	replaceTheme(theme);
	setSettings(settings);

	for (const [key, value] of Object.entries(getSettings())) rootData[key] = String(value);

	refreshSettingsPage();
	return applyWorkerSetting(getSettings().serviceWorker);
}

exportButton.addEventListener("click", async () => {
	clearTimeout(exportTimeout);
	resetImport();

	try {
		const code = await buildCode();
		field.value = code;
		field.select();

		try {
			await navigator.clipboard.writeText(code);
			exportButton.classList.add("done");
			exportButton.textContent = "Copied";
		} catch {
			exportButton.classList.add("error");
			exportButton.textContent = "Error, try manual.";
		}
	} catch {
		exportButton.classList.add("error");
		exportButton.textContent = "An error occurred.";
	}

	exportTimeout = setTimeout(() => {
		exportButton.classList.remove("done", "error");
		exportButton.textContent = exportLabel;
	}, 1500);
});

importButton.addEventListener("click", async () => {
	if (pending && importButton.classList.contains("armed")) {
		const data = pending;
		resetImport();

		try {
			const needsReload = await applyImport(data);
			field.value = "";
			importButton.classList.add("done");
			importButton.textContent = needsReload ? "Imported. Reloading..." : "Imported";
			if (needsReload) setTimeout(() => location.reload(), 600);
			else importTimeout = setTimeout(resetImport, 1500);
		} catch {
			showImportError();
		}
		return;
	}

	resetImport();
	if (!field.value.trim()) return;

	try {
		pending = await readCode(field.value);
	} catch (error) {
		showImportError(error?.message);
		return;
	}

	importButton.classList.add("armed");
	importButton.textContent = "Tap again to confirm";
	importTimeout = setTimeout(resetImport, 8000);
});

field.addEventListener("input", resetImport);
importButton.addEventListener("blur", resetImport);
