import { validSolutions, validGuesses, dailyWords } from "./data.js";
import {
	getCellCharacter,
	initGrid,
	setCellActive,
	setCellState,
	setCellCharacter,
	shakeRow,
	flipRow,
	resetGrid,
	fadeCells,
} from "./grid.js";

import { initKeyboard, resetKeyboard, setKeyState } from "./keyboard.js";
import { createTimer } from "./timer.js";
import { getGameStats, recordGame } from "./stats.js";
import { closeResults, displayResults } from "./results.js";
import { xor } from "./checker.js";

const settings = {
	showTimer: true,
	speedrun: false,
	hardcore: false,
};
const root = document.documentElement;
const keyQueue = [];
const guessPatternMap = {
	correct: "🟩",
	present: "🟨",
	absent: "⬛",
};

const guessData = [];
let allStats;
let mode;
let puzzleDate = null;
let timer = null;
let animController = null;
let keyQueuePromise = null;
let restoreAnimationPromise = null;
let gameRouteActive = false;
let isAnimating = false;
let isPlaying = true;
let gameStatus = "playing";
let targetWord = "";
let typedWord = Array(5);
let guessPattern = "";
let currentCol = 0;
let currentRow = 0;

function saveGameProgress() {
	if (!gameRouteActive || !targetWord || (mode === "infinite" && gameStatus !== "playing")) return;

	const saved = {
		date: mode === "daily" ? puzzleDate : undefined,
		target: targetWord,
		guessData: [...guessData],
		currentGuess: typedWord,
		currentCol,
		elapsedMs: timer.getTimeMs(),
		status: gameStatus,
	};

	try {
		localStorage.setItem(`${mode}_progress_beta`, btoa(xor(JSON.stringify(saved))));
	} catch {}
}

function getGameProgress(key) {
	try {
		const stored = JSON.parse(xor(atob(localStorage.getItem(key))));
		if (!stored || typeof stored !== "object" || Array.isArray(stored)) return;
		return stored;
	} catch {
		return;
	}
}

function restoreGameProgress() {
	let progress;
	try {
		progress = getGameProgress(`${mode}_progress_beta`);
	} catch {
		return { ok: false };
	}

	const status = progress?.status ?? "playing";
	let previousGuessTime = -1;
	const validGuessData =
		Array.isArray(progress?.guessData) &&
		progress.guessData.length <= 6 &&
		progress.guessData.every((entry) => {
			if (
				typeof entry?.word !== "string" ||
				!/^[a-z]{5}$/i.test(entry.word) ||
				!Number.isFinite(entry.elapsedMs) ||
				entry.elapsedMs < previousGuessTime
			)
				return false;
			previousGuessTime = entry.elapsedMs;
			return true;
		});

	if (
		!progress ||
		!validGuessData ||
		typeof progress.target !== "string" ||
		!/^[a-z]{5}$/i.test(progress.target) ||
		(mode === "daily" && progress.date !== puzzleDate) ||
		!["playing", "won", "lost"].includes(status) ||
		(status === "playing" && progress.guessData.length >= 6) ||
		(status === "won" && progress.guessData.at(-1)?.word.toLowerCase() !== progress.target.toLowerCase()) ||
		(status === "lost" && progress.guessData.length !== 6) ||
		!Number.isFinite(progress.elapsedMs ?? 0) ||
		(progress.elapsedMs ?? 0) < 0
	)
		return { ok: false };

	targetWord = progress.target.toLowerCase();
	guessData.length = 0;
	guessData.push(...progress.guessData);
	currentRow = 0;
	currentCol = 0;
	guessPattern = "";
	const savedGuess = Array.isArray(progress.currentGuess) ? progress.currentGuess : [];
	const gridEl = document.getElementById("grid");
	typedWord = Array.from({ length: 5 }, (_, index) =>
		typeof savedGuess[index] === "string" && /^[a-z]$/i.test(savedGuess[index]) ?
			savedGuess[index].toLowerCase()
		:	null,
	);
	const firstEmpty = typedWord.findIndex((letter) => !letter);
	currentCol =
		Number.isInteger(progress.currentCol) ? Math.max(0, Math.min(5, progress.currentCol))
		: firstEmpty === -1 ? 5
		: firstEmpty;
	gameStatus = progress.status ?? "playing";
	isPlaying = gameStatus === "playing";
	timer.setTimeMs(progress.elapsedMs ?? 0);

	const rows = [];

	gridEl.classList.add("no-animate");
	for (const { word: guess } of guessData) {
		const row = currentRow++;
		const result = scoreGuess(guess.toLowerCase(), targetWord);
		rows.push(row);
		for (let col = 0; col < 5; col++) {
			setCellCharacter(row, col, guess[col], false);
			setCellState(row, col, result[col]);
			setKeyState(guess[col].toUpperCase(), result[col]);
			guessPattern += guessPatternMap[result[col]] ?? "☒";
		}

		guessPattern += "\n";
	}

	for (let col = 0; col < typedWord.length; col++)
		if (typedWord[col]) setCellCharacter(currentRow, col, typedWord[col]);

	const shouldResumeTimer =
		gameStatus === "playing" && (typedWord.some(Boolean) || guessData.length > 0 || (progress.elapsedMs ?? 0) > 0);

	if (gameStatus === "playing") setCellActive(currentRow, Math.min(currentCol, 4));
	else timer.stop();
	if (shouldResumeTimer) timer.start();

	void gridEl.offsetWidth;
	gridEl.classList.remove("no-animate");

	return { ok: true };
}

function scoreGuess(guess, target) {
	const remaining = {};
	const result = Array(5);

	for (let i = 0; i < 5; i++) {
		if (guess[i] === target[i]) result[i] = "correct";
		else remaining[target[i]] = (remaining[target[i]] || 0) + 1;
	}

	for (let i = 0; i < 5; i++) {
		if (result[i] === "correct") continue;
		if (remaining[guess[i]] > 0) {
			result[i] = "present";
			remaining[guess[i]]--;
		} else result[i] = "absent";
	}

	return result;
}

function enqueuKey(key) {
	if (root.dataset.ready !== "true" || !isPlaying) return;
	keyQueue.push(key);
	proccessKeyQueue();
}

async function proccessKeyQueue() {
	if (keyQueuePromise) return;

	keyQueuePromise = (async () => {
		while (keyQueue.length && isPlaying) await handleKey(keyQueue.shift());
	})().finally(() => {
		keyQueuePromise = null;
		if (isPlaying && keyQueue.length) proccessKeyQueue();
		else if (!isPlaying) keyQueue.length = 0;
	});
}

function getResults() {
	const rawTimes = guessData?.map(({ elapsedMs }) => elapsedMs) ?? [];
	const times = rawTimes.map((time, index) => time - (index ? rawTimes[index - 1] : 0));
	const letters = guessData.flatMap(({ word }) => [...word.toUpperCase()]);
	return {
		word: targetWord,
		date: mode === "daily" ? puzzleDate : null,
		guessPattern,
		won: gameStatus === "won",
		gameMode: mode,
		totalMs: timer.getTimeMs(),
		averageGuessMs: times.length ? times.reduce((sum, time) => sum + time, 0) / times.length : null,
		fastestGuessMs: guessData.length ? Math.min(...times) : null,
		slowestGuessMs: guessData.length ? Math.max(...times) : null,
		firstGuessMs: times[0] ?? null,
		guesses: guessData.length,
		lettersUsed: new Set(letters),
		favoriteLetter: ((letters) => {
			if (!letters.length) return "-";
			const counts = {};
			const maxed = { letter: "", count: 0 };
			for (const letter of letters) {
				counts[letter] = (counts[letter] || 0) + 1;
				if (counts[letter] > maxed.count || (counts[letter] === maxed.count && letter < maxed.letter)) {
					maxed.letter = letter;
					maxed.count = counts[letter];
				}
			}
			return maxed.letter;
		})(letters),
		streak: allStats?.[`${mode}Streak`]?.current,
		hardcore: settings.hardcore,
	};
}

async function handleKey(inputKey) {
	if (restoreAnimationPromise) await restoreAnimationPromise;
	if (isAnimating || gameStatus !== "playing" || !isPlaying) return;
	const key = inputKey.toUpperCase();

	switch (key) {
		case "ENTER": {
			const word = typedWord.join("").toLowerCase();
			if (word.length < 5) return;

			if (!validGuesses.has(word)) {
				shakeRow(currentRow);
				return;
			}

			const result = scoreGuess(word, targetWord);

			for (let i = 0; i < 5; i++) {
				guessPattern += guessPatternMap[result[i]] ?? "☒";
				setCellState(currentRow, i, result[i]);
			}

			const oldTypedWord = typedWord.join("").toUpperCase();
			guessData.push({ word, elapsedMs: timer.getTimeMs() });
			guessPattern += "\n";
			currentRow++;
			currentCol = 0;
			typedWord = Array(5);

			const won = word === targetWord;

			if (won || currentRow === 6) {
				gameStatus = won ? "won" : "lost";
				isPlaying = false;
				timer.stop();
				allStats = await recordGame({
					mode,
					puzzleDate,
					gameStatus,
					targetWord,
					guessData,
					elapsedMs: timer.getTimeMs(),
				});
				if (mode === "infinite") localStorage.removeItem("infinite_progress_beta");
			}

			if (mode === "daily" || !won) saveGameProgress();

			isAnimating = true;
			animController = new AbortController();

			try {
				await flipRow(currentRow - 1, {
					onTileFlip: (index) => setKeyState(oldTypedWord[index], result[index]),
					won,
					signal: animController.signal,
				});
			} finally {
				animController = null;
				keyQueue.length = 0;
				isAnimating = false;
			}

			if (won || gameStatus === "lost") {
				displayResults(getResults());
				return;
			}

			setCellActive(currentRow, currentCol);
			break;
		}

		case "BACKSPACE":
			if (getCellCharacter(currentRow, currentCol)) {
				typedWord[currentCol] = null;
				setCellCharacter(currentRow, currentCol, "");
				saveGameProgress();
				return;
			}

			if (currentCol < 1) return;

			typedWord[currentCol - 1] = null;
			setCellCharacter(currentRow, --currentCol, "");
			setCellActive(currentRow, currentCol);
			saveGameProgress();

			break;

		default:
			if (!/^[a-z]$/i.test(key) || currentCol > 4) return;

			timer.start();
			setCellCharacter(currentRow, currentCol, key);
			typedWord[currentCol] = key.toLowerCase();
			currentCol++;

			if (currentCol <= 4) setCellActive(currentRow, currentCol);
			saveGameProgress();
			break;
	}
}

function setSettings(newSettings) {
	if (!newSettings || typeof newSettings !== "object") return;

	for (const [key, value] of Object.entries(newSettings)) {
		if (!Object.hasOwn(settings, key) || typeof settings[key] !== typeof value) continue;
		settings[key] = value;
	}

	try {
		localStorage.setItem("settings", JSON.stringify(settings));
	} catch {}
}

function onSwitch(dir, absolute = false) {
	if (dir === undefined || isAnimating || !isPlaying) return;

	if (absolute) currentCol = Math.max(0, Math.min(4, Number(dir)));
	else if (dir === -1) currentCol = Math.max(0, currentCol - 1);
	else if (dir === 1) currentCol = Math.min(4, currentCol + 1);
	else if (dir === "start") currentCol = 0;
	else if (dir === "end") currentCol = 4;
	else return;

	setCellActive(currentRow, currentCol);
}

function initGame() {
	initKeyboard(enqueuKey, onSwitch);
	initGrid(true, onSwitch);
	window.addEventListener("pagehide", saveGameProgress);
}

async function newGame(gamemode, forcedDate = null, shouldFade = false) {
	closeResults();
	await stopGame(shouldFade);

	targetWord = "";
	mode = gamemode;
	puzzleDate = gamemode === "daily" ? (forcedDate ?? new Date().toLocaleDateString("en-CA")) : null;
	allStats = getGameStats();

	isPlaying = true;
	gameStatus = "playing";
	guessData.length = 0;
	typedWord = Array(5);
	guessPattern = "";
	currentCol = 0;
	currentRow = 0;
	resetKeyboard();
	resetGrid();

	timer = createTimer({
		displayEl: document.getElementById("time"),
	});
	gameRouteActive = true;

	const restored = await restoreGameProgress();

	if (restored.ok && shouldFade && gameStatus === "playing") {
		const gridEl = document.getElementById("grid");
		gridEl.classList.remove("restoring");
		gridEl.classList.add("restoring");
		try {
			const fades = gridEl
				.getAnimations({ subtree: true })
				.filter((animation) => animation.animationName === "fade-cells");
			await Promise.all(fades.map((animation) => animation.finished.catch(() => {})));
		} finally {
			gridEl.classList.remove("restoring");
		}
	}

	if (restored.ok && gameStatus !== "playing") return getResults();
	if (restored.ok) return;

	targetWord =
		gamemode === "daily" ?
			dailyWords[puzzleDate]
		:	validSolutions[Math.floor(Math.random() * validSolutions.length)];
	if (!targetWord) throw new Error("Unable to select a target word.");
	setCellActive(0, 0);
}

async function stopGame(shouldFade = false) {
	isPlaying = false;
	animController?.abort();
	timer?.stop();
	saveGameProgress();
	const fadePromise = shouldFade ? fadeCells() : Promise.resolve();
	await keyQueuePromise;
	await restoreAnimationPromise;
	await fadePromise;
	gameRouteActive = false;
	timer?.reset();
	keyQueue.length = 0;
}

export { initGame, newGame, stopGame, setSettings };
