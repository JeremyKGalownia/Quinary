import {
	initKeyboard,
	updateKeyboardKey,
	resetKeyboard,
	finishKeyboardRestore,
	setKeyboardDisabled,
} from "./keyboard.js";
import {
	resetGrid,
	finishRestore,
	getCell,
	setCellLetter,
	setCellState,
	setCellActive,
	shakeRow,
	revealRow,
	fadeCells,
} from "./board.js";
import { createTimer } from "./timer.js";

const time = document.getElementById("time");
const grid = document.getElementById("grid");
const keyQueue = [];

let hardcoreStatus = null;
let validSolutions;
let validGuesses;
let dailyWord;
let timer;
let isReady = false;
let isProcessingQueue = false;
let currentCol = 0;
let currentRow = 0;
let targetWord = "";
let typedWord = "";
let isAnimating = false;
let hasStarted = false;
let gameMode;
let gameStatus;
let initialized = false;
let guessData = [];
let errorTimeout;
const idleWaiters = [];

function getDailyDate() {
	return new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}

function readSavedGame() {
	try {
		const saved = JSON.parse(localStorage.getItem(`${gameMode}_progress`));
		if (!saved || (gameMode === "daily" && saved.date !== getDailyDate())) return null;
		return saved;
	} catch {
		return null;
	}
}

function saveGame() {
	if (!targetWord) return;
	if (gameMode === "infinite" && (!hasStarted || gameStatus !== "playing")) return;

	const saved = {
		date: gameMode === "daily" ? getDailyDate() : undefined,
		target: targetWord,
		guessData: [...guessData],
		currentGuess: typedWord,
		elapsedMs: timer.getTimeMs(),
		status: gameStatus,
		hardcoreStatus,
	};

	try {
		localStorage.setItem(`${gameMode}_progress`, JSON.stringify(saved));
	} catch {}
}

function clearSavedGame() {
	try {
		localStorage.removeItem(`${gameMode}_progress`);
	} catch {}
}

function readGameHistory() {
	try {
		const history = JSON.parse(localStorage.getItem("game_history"));

		return {
			daily: Array.isArray(history?.daily) ? history.daily : [],
			infinite: Array.isArray(history?.infinite) ? history.infinite : [],
		};
	} catch {
		return { daily: [], infinite: [] };
	}
}

function recordGame() {
	const history = readGameHistory();
	const date = getDailyDate();

	const record = {
		date,
		target: targetWord,
		guessData: [...guessData],
		elapsedMs: timer.getTimeMs(),
		status: gameStatus,
		hardcore: hardcoreStatus === true,
		completedAt: new Date().toISOString(),
  };


	if (gameMode === "daily") {
		const index = history.daily.findIndex((game) => game.date === date);
		if (index === -1) history.daily.push(record);
		else history.daily[index] = record;
	} else {
		history.infinite.push(record);
	}

	try {
		localStorage.setItem("game_history", JSON.stringify(history));
	} catch (error) {
		console.error("Failed to save game history:", error);
	}
}

function getGameResults() {
	const cumulativeTimes = guessData.map(({ elapsedMs }) => elapsedMs);

	const hasGuessTimes =
		cumulativeTimes.length > 0 &&
		cumulativeTimes.every(
			(time, index) => Number.isFinite(time) && time > 0 && (index === 0 || time >= cumulativeTimes[index - 1]),
		);

	const guessTimes =
		hasGuessTimes ? cumulativeTimes.map((time, index) => time - (index ? cumulativeTimes[index - 1] : 0)) : [];

	const lettersUsed = new Set(guessData.flatMap(({ word }) => [...word.toUpperCase()])).size;
	const tiles = { correct: "🟩", present: "🟨", absent: "⬛" };
	const pattern = guessData
		.map(({ word }) => scoreGuess(word, targetWord).map((state) => tiles[state]).join(""))
		.join("\n");

	return {
		word: targetWord,
		date: gameMode === "daily" ? getDailyDate() : null,
		pattern,
		won: gameStatus === "won",
		gameMode,
		totalMs: timer.getTimeMs(),
		averageGuessMs: guessTimes.length ? guessTimes.reduce((sum, time) => sum + time, 0) / guessTimes.length : null,
		fastestGuessMs: guessTimes.length ? Math.min(...guessTimes) : null,
		slowestGuessMs: guessTimes.length ? Math.max(...guessTimes) : null,
		firstGuessMs: guessTimes[0] ?? null,
		guesses: guessData.length,
		lettersUsed,
		hardcore: hardcoreStatus === true,
	};
}

function dispatchGameResults() {
	document.dispatchEvent(new CustomEvent("gamecomplete", { detail: getGameResults() }));
}

function scoreGuess(guess, target) {
	const remaining = Object.create(null);
	const result = Array(5);

	for (let i = 0; i < 5; i++) {
		if (guess[i] === target[i]) {
			result[i] = "correct";
		} else {
			remaining[target[i]] = (remaining[target[i]] || 0) + 1;
		}
	}

	for (let i = 0; i < 5; i++) {
		if (result[i] === "correct") continue;
		const letter = guess[i];
		if (remaining[letter] > 0) {
			result[i] = "present";
			remaining[letter]--;
		} else {
			result[i] = "absent";
		}
	}

	return result;
}

function validateHardcoreGuess(guess) {
	if (document.documentElement.dataset.hardcore !== "true" || !guessData.length) return null;

	const fixed = Array(5);
	const misplaced = Array.from({ length: 5 }, () => new Set());
	const requiredCounts = Object.create(null);

	for (const { word } of guessData) {
		const result = scoreGuess(word, targetWord);
		const rowCounts = Object.create(null);

		for (let i = 0; i < 5; i++) {
			if (result[i] === "correct") fixed[i] = word[i];
			if (result[i] === "present") misplaced[i].add(word[i]);
			if (result[i] !== "absent") rowCounts[word[i]] = (rowCounts[word[i]] || 0) + 1;
		}

		for (const [letter, count] of Object.entries(rowCounts)) {
			requiredCounts[letter] = Math.max(requiredCounts[letter] || 0, count);
		}
	}

	for (let i = 0; i < 5; i++) {
		if (fixed[i] && guess[i] !== fixed[i]) return "Keep green letters in their positions";
		if (misplaced[i].has(guess[i])) return "Move yellow letters to different positions";
	}

	for (const [letter, count] of Object.entries(requiredCounts)) {
		if ([...guess].filter((character) => character === letter).length < count) {
			return "Use all revealed letters, including duplicates";
		}
	}

	return null;
}

function showGuessError(message) {
	clearTimeout(errorTimeout);
	delete grid.dataset.error;
	void grid.offsetWidth;
	grid.dataset.error = message;
	errorTimeout = setTimeout(() => {
		delete grid.dataset.error;
		errorTimeout = null;
	}, 1500);
}

function restoreGame(savedGame) {
	targetWord = savedGame.target;

	guessData =
		Array.isArray(savedGame.guessData) ?
			savedGame.guessData.map((entry) => (typeof entry === "string" ? { word: entry, elapsedMs: 0 } : entry))
		:	(savedGame.guesses ?? []).map((word) => ({ word, elapsedMs: 0 }));

	currentRow = 0;
	currentCol = 0;
	typedWord = savedGame.currentGuess ?? "";
	gameStatus = savedGame.status;
	hasStarted = savedGame.elapsedMs > 0 || guessData.length > 0 || typedWord.length > 0;

	hardcoreStatus = savedGame.hardcoreStatus ?? null;

	if (gameStatus === "playing") {
		const enabled = document.documentElement.dataset.hardcore === "true";

		if (enabled && hardcoreStatus === null) {
			hardcoreStatus = guessData.length <= 1;
		} else if (!enabled && hardcoreStatus === true) {
			hardcoreStatus = false;
		}
	}

	if (hasStarted) timer.setTimeMs(savedGame.elapsedMs);

	for (const { word: guess } of guessData) {
		const result = scoreGuess(guess, targetWord);
		for (let col = 0; col < 5; col++) {
			setCellLetter(col, currentRow, guess[col], false);
			setCellState(col, currentRow, result[col]);
			updateKeyboardKey(guess[col], result[col], false);
		}
		currentRow++;
	}

	for (let col = 0; col < typedWord.length; col++) {
		setCellLetter(col, currentRow, typedWord[col], false);
	}
	currentCol = typedWord.length;

	if (gameStatus === "playing") {
		setCellActive(currentCol, currentRow, false);
		if (hasStarted) timer.start();
	} else {
		timer.stop();
		setKeyboardDisabled(true);
	}
}

async function handleKey(key) {
	if (isAnimating || !isReady || gameStatus !== "playing") return;
	const keyF = String(key).toLowerCase();

	if (/^[a-z]$/.test(keyF)) {
		if (currentCol >= 5) return;
		if (!hasStarted) {
			hasStarted = true;
			timer.start();
		}

		typedWord += keyF;
		setCellLetter(currentCol, currentRow, keyF);
		setCellActive(++currentCol, currentRow);
		saveGame();
		return;
	}

	if (keyF === "backspace") {
		if (currentCol === 0) return;
		typedWord = typedWord.slice(0, -1);
		getCell(--currentCol, currentRow).querySelector("span")?.remove();
		setCellActive(currentCol, currentRow);
		saveGame();
		return;
	}

	if (keyF !== "enter" || typedWord.length !== 5) return;
	if (!validGuesses.has(typedWord)) {
		keyQueue.length = 0;
		isAnimating = true;
		await shakeRow(currentRow);
		isAnimating = false;
		return;
	}

	const hardcoreError = validateHardcoreGuess(typedWord);
	if (hardcoreError) {
		keyQueue.length = 0;
		showGuessError(hardcoreError);
		isAnimating = true;
		await shakeRow(currentRow);
		isAnimating = false;
		return;
	}

	const guess = typedWord;
	const rowIndex = currentRow;
	const won = guess === targetWord;
	const result = scoreGuess(guess, targetWord);

	guessData.push({ word: guess, elapsedMs: timer.getTimeMs() });

	for (let i = 0; i < 5; i++) setCellState(i, rowIndex, result[i]);
	typedWord = "";
	currentCol = 0;
	currentRow++;

	if (won || currentRow === 6) {
		gameStatus = won ? "won" : "lost";
		timer.stop();
		recordGame();

		if (gameMode === "daily") saveGame();
		else clearSavedGame();
	} else {
		saveGame();
	}

	keyQueue.length = 0;
	isAnimating = true;
	await revealRow(rowIndex, { won, onTileFlip: (i) => updateKeyboardKey(guess[i], result[i]) });
	isAnimating = false;

	if (gameStatus !== "playing") {
		setKeyboardDisabled(true);
		dispatchGameResults();
		return;
	}

	setCellActive(currentCol, currentRow);
}

function enqueueKey(key) {
	const root = document.documentElement;
	if (
		!isReady ||
		isAnimating ||
		root.dataset.ready === "false" ||
		root.dataset.navigating === "true" ||
		gameStatus !== "playing"
	)
		return;
	keyQueue.push(key);
	processKeyQueue();
}

async function processKeyQueue() {
	if (isProcessingQueue) return;
	isProcessingQueue = true;
	try {
		while (keyQueue.length) await handleKey(keyQueue.shift());
	} finally {
		isProcessingQueue = false;
		if (keyQueue.length) processKeyQueue();
		else idleWaiters.splice(0).forEach((resolve) => resolve());
	}
}

async function reset(animate = true) {
	clearTimeout(errorTimeout);
	delete grid.dataset.error;
	errorTimeout = null;
	isReady = false;
	hasStarted = false;
	keyQueue.length = 0;
	isAnimating = true;
	timer?.reset();
  guessData = [];
  hardcoreStatus = document.documentElement.dataset.hardcore === "true" ? true : null;

	resetKeyboard();
	setKeyboardDisabled(false);
	if (animate) await fadeCells();
	resetGrid();

	currentCol = 0;
	currentRow = 0;
	typedWord = "";
	gameStatus = "playing";
}

function setHardcore(enabled) {
	if (gameStatus !== "playing") return;

	if (!enabled && hardcoreStatus === true) {
		hardcoreStatus = false;
	} else if (enabled && hardcoreStatus === null) {
		hardcoreStatus = guessData.length <= 1;
	}

	saveGame();
}

async function newGame(animateReset = true) {
	await reset(animateReset);

	const saved = readSavedGame();
	if (saved && (gameMode === "daily" || saved.status === "playing")) {
		restoreGame(saved);
		await Promise.all([finishRestore(), finishKeyboardRestore()]);
		isAnimating = false;
		isReady = true;

		if (gameStatus !== "playing") dispatchGameResults();
		return;
  }
  
	if (saved) clearSavedGame();

	targetWord =
		gameMode === "daily" && dailyWord?.length === 5 ?
			dailyWord
		:	validSolutions[Math.floor(Math.random() * validSolutions.length)];
	if (!/^[a-z]{5}$/.test(targetWord)) throw new Error("Unable to get valid word");

	gameStatus = "playing";
	setCellActive(currentCol, currentRow, false);
	await Promise.all([finishRestore(), finishKeyboardRestore()]);
	saveGame();
	isAnimating = false;
	isReady = true;
}

async function initGame(wordData, mode, speedrun = false) {
	if (!wordData?.validSolutions?.length || !wordData.validGuesses) {
		throw new TypeError("Invalid word lists receiveds");
	}
	if (!["daily", "infinite"].includes(mode)) {
		throw new TypeError(`Unknown game mode: ${mode}`);
	}

	validSolutions = wordData.validSolutions;
	validGuesses = new Set([...wordData.validGuesses]);
	dailyWord = wordData.dailyWord;
	gameMode = mode;

	if (initialized) timer.setSpeedrun(speedrun);
	else {
		timer = createTimer(time, speedrun, saveGame);
		initKeyboard(enqueueKey);
		initialized = true;
	}

	setKeyboardDisabled(false);
	await newGame(false);
}

async function pauseGame() {
	if (!initialized) return;
	isReady = false;
	keyQueue.length = 0;
	timer.stop();
	saveGame();
	if (isProcessingQueue) await new Promise((resolve) => idleWaiters.push(resolve));
}

async function startNewGame() {
	if (!initialized || gameMode !== "infinite" || gameStatus === "playing") return false;
	await newGame();
	return true;
}

export { initGame, pauseGame, startNewGame, setHardcore };