import { initKeyboard, updateKeyboardKey, resetKeyboard } from "./keyboard.js";
import { resetGrid, getCell, setCellState, setCellActive, shakeRow, revealRow, fadeCells } from "./board.js";
import { createTimer } from "./timer.js";

const time = document.getElementById("time");
const symbols = { correct: "🟩", present: "🟨", absent: "⬛" };
const keyQueue = [];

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
let pattern = "";
let isAnimating = false;
let hasStarted = false;
let gameMode = "casual";
let initialized = false;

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

async function handleKey(key) {
	if (isAnimating || !isReady) return;
	const keyF = String(key).toLowerCase();

	if (/^[a-z]$/.test(keyF)) {
		if (currentCol >= 5) return;
		if (!hasStarted) {
			hasStarted = true;
			timer.start();
		}

		typedWord += keyF;
		const span = document.createElement("span");
		span.textContent = keyF;
		getCell(currentCol, currentRow).appendChild(span);
		setCellActive(++currentCol, currentRow);
		return;
	}

	if (keyF === "backspace") {
		if (currentCol === 0) return;
		typedWord = typedWord.slice(0, -1);
		getCell(--currentCol, currentRow).querySelector("span")?.remove();
		setCellActive(currentCol, currentRow);
		return;
	}

	if (keyF !== "enter" || typedWord.length !== 5) return;

	if (!validGuesses.has(typedWord)) {
		shakeRow(currentRow);
		return;
	}

	const guess = typedWord;
	const won = guess === targetWord;
	const result = scoreGuess(guess, targetWord);

	for (let i = 0; i < 5; i++) {
		setCellState(i, currentRow, result[i]);
		pattern += symbols[result[i]];
	}

	if (won) timer.stop();

	isAnimating = true;
	await revealRow(currentRow, { won, onTileFlip: (i) => updateKeyboardKey(guess[i], result[i]) });
	isAnimating = false;

	if (won) {
		alert(`Time: ${timer.getElapsed()}`);
	}

	keyQueue.length = 0;
	currentCol = 0;
	typedWord = "";
	currentRow++;

	if (won || currentRow === 6) {
		if (!won) alert(`The word was ${targetWord}\nTime: ${timer.getElapsed()}`);
		await newGame();
		return;
	}

	setCellActive(currentCol, currentRow);
}

function enqueueKey(key) {
	if (!isReady) return;
	keyQueue.push(key);
	processKeyQueue();
}

async function processKeyQueue() {
	if (isProcessingQueue) return;
	isProcessingQueue = true;
	try {
		while (keyQueue.length) {
			await handleKey(keyQueue.shift());
		}
	} finally {
		isProcessingQueue = false;
		if (keyQueue.length) processKeyQueue();
	}
}

async function newGame() {
	hasStarted = false;
	keyQueue.length = 0;
	isAnimating = true;

	timer.reset();

	resetKeyboard();
	await fadeCells();
	resetGrid();

	currentCol = 0;
	currentRow = 0;
	pattern = "";
	typedWord = "";

	targetWord =
		gameMode === "daily" && dailyWord?.length === 5 ?
			dailyWord.toLowerCase()
		:	validSolutions[Math.floor(Math.random() * validSolutions.length)].toLowerCase();

	setCellActive(currentCol, currentRow);
	isAnimating = false;
}

async function initGame(wordData, mode = "casual") {
	if (initialized) throw new Error("The game has already been initialized.");
	if (!wordData?.validSolutions?.length || !(wordData.validGuesses instanceof Set)) {
		throw new TypeError("initGame requires validSolutions and validGuesses.");
	}

	validSolutions = wordData.validSolutions;
	validGuesses = wordData.validGuesses;
	dailyWord = wordData.dailyWord;
	gameMode = mode === "daily" ? "daily" : "casual";
	timer = timer = createTimer(time, {
		speedrun: document.documentElement.dataset.speedrun === "true",
	});
	initialized = true;

	// constructGrid();
	initKeyboard(enqueueKey);
	await newGame();
	isReady = true;
}

export { initGame };
