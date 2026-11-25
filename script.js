import { wordDataPromise } from "./data.js";
import { setKeyActive, initKeyboard, updateKeyboardKey, resetKeyboard } from "./keyboard.js";
import { constructGrid, getCell, setCellActive, setCellState, resetGrid } from "./board.js";

const time = document.getElementById("time");
const grid = document.getElementById("grid");
const keyboard = document.getElementById("keyboard");
const menu = document.getElementById("menu");
const dailyBtn = document.getElementById("daily")
const casualBtn = document.getElementById("casual");
const keyQueue = [];

if (!grid || !keyboard) {
	throw new Error("Could not find #grid or #keyboard.");
}

const validPages = new Set(["daily", "casual"])
const states = ["correct", "present", "absent"];
const symbols = { correct: "🟩", present: "🟨", absent: "⬛" };

let validSolutions;
let validGuesses;
let dailyWord;
let isReady = false;
let isProcessingQueue = false;
let currentCol = 0;
let currentRow = 0;
let targetWord = "";
let typedWord = "";
let pattern = "";
let isAnimating = false;
let startTime = null;
let hasStarted = false;
let intervalId = null;

function formatTime(time, ms = false) {
	const minutes = Math.floor(time / 60000);
	const seconds = Math.floor((time % 60000) / 1000);

	return `${minutes}:${String(seconds).padStart(2, "0")}${
		ms ? `.${String(Math.floor((time % 1000) / 10)).padStart(2, "0")}` : ""
	}`;
}

function stopTimer() {
	if (intervalId === null) {
		return;
	}

	clearInterval(intervalId);
	intervalId = null;
}

function startTimer() {
	if (intervalId !== null) {
		return;
	}
	if (!startTime) {
		startTime = performance.now();
	}
	intervalId = setInterval(() => {
		time.textContent = formatTime(Math.floor(performance.now() - startTime));
	}, 250);
}

function resetTimer() {
	stopTimer();
	hasStarted = false;
	time.textContent = "--:--";
}

function getElapsed() {
	return formatTime(performance.now() - startTime, true);
}

function cssTimeToMs(value) {
	const time = value.trim().split(",")[0];
	const number = Number.parseFloat(time);
	return Number.isNaN(number) ? 0 : number * (time.endsWith("ms") ? 1 : 1000);
}

function flipRow(guess, result, won = false) {
	return new Promise((resolve) => {
		isAnimating = true;
		const row = grid.children[currentRow];
		const cells = [...row.children];
		const lastCell = cells[4];
		const activeCell = row.querySelector(".cell.active");

		const pending = new Set(won ? ["flip", "bounce"] : ["flip"]);

		function onAnimationEnd(event) {
			if (event.target !== lastCell || !pending.has(event.animationName)) return;

			pending.delete(event.animationName);
			if (pending.size) return;

			lastCell.removeEventListener("animationend", onAnimationEnd);
			activeCell?.classList.remove("active-fading");
			row.classList.remove("flip");
			isAnimating = false;
			resolve();
		}

		lastCell.addEventListener("animationend", onAnimationEnd);

		if (won) row.classList.add("win");

		activeCell?.classList.add("active-fading");
		activeCell?.classList.remove("active");
		row.classList.add("flip");

		cells.forEach((cell, i) => {
			const style = getComputedStyle(cell);
			const delay = cssTimeToMs(style.animationDelay);
			const duration = cssTimeToMs(style.animationDuration);
			setTimeout(() => updateKeyboardKey(guess[i], result[i]), delay + duration / 2);
		});
	});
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

async function handleKey(key) {
	if (isAnimating || !isReady) return;
	const keyF = key.toLowerCase();

	if (/^[a-z]$/.test(keyF)) {
		if (currentCol >= 5) return;
		if (!hasStarted) {
			hasStarted = true;

			startTimer();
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

	if (keyF !== "enter" || typedWord.length !== 5) {
		return;
	}

	if (!validGuesses.has(typedWord)) {
		const row = grid.children[currentRow];
		row.classList.add("shake");
		row.addEventListener("animationend", () => row.classList.remove("shake"), { once: true });
		return;
	}

	const guess = typedWord;
	const won = guess === targetWord;
	const result = scoreGuess(guess, targetWord);

	for (let i = 0; i < 5; i++) {
		setCellState(i, currentRow, result[i]);
		pattern += symbols[result[i]];
	}

	if (won) {
		const elapsed = getElapsed();
		stopTimer();
		alert(`Time: ${elapsed}`);
	}
	await flipRow(guess, result, won);

	keyQueue.length = 0;
	currentCol = 0;
	typedWord = "";
	currentRow++;

	if (won || currentRow === 6) {
		if (!won) {
			alert(`The word was ${targetWord}`);
		}
		await newGame();
		return;
	}

	setCellActive(currentCol, currentRow);
}

function enqueueKey(key) {
	if(!isReady) return;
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
		if (keyQueue.length) {
			processKeyQueue();
		}
	}
}

async function newGame() {
	resetTimer();
	keyQueue.length = 0;
	isAnimating = true;
	resetKeyboard();

	const cells = [...grid.querySelectorAll(".cell")];
	const coloredCells = cells.filter((cell) => cell.matches(".correct, .present, .absent"));

	if (coloredCells.length) {
		grid.classList.add("resetting");
		void grid.offsetWidth;

		const cell = coloredCells[0];
		const transition = new Promise((resolve) => {
			function onEnd(event) {
				if (event.propertyName !== "background-color") return;
				cell.removeEventListener("transitionend", onEnd);
				resolve();
			}
			cell.addEventListener("transitionend", onEnd);
		});

		cells.forEach((c) => {
			c.classList.remove(...states, "active", "active-fading");
		});

		await transition;
	}

	resetGrid();
	grid.classList.remove("resetting");

	currentCol = 0;
	currentRow = 0;
	pattern = "";
	typedWord = "";

	const daily = new URLSearchParams(window.location.search).has("daily");

	targetWord =
		daily && dailyWord?.length === 5 ?
			dailyWord
		:	validSolutions[Math.floor(Math.random() * validSolutions.length)].toLowerCase();

	setCellActive(currentCol, currentRow);
	isAnimating = false;
}

function renderPage() {
	const page = location.search.slice(1).split("&", 1)[0];
	
	if(!validPages.has(page)) {
		menu.classList.remove("hide")
		return
	}
	menu.classList.add("hide")
}

function navigateTo(url) {
	history.pushState({}, "", url);
	renderPage();
}

constructGrid();
initKeyboard(enqueueKey, states);

document.addEventListener("click", (e) => {
	const link = e.target.closest("[data-link]");
	if (link) {
		e.preventDefault();
		if (typeof navigateTo === "function") {
			navigateTo(link.getAttribute("href"));
		}
	}
});

dailyBtn.addEventListener("click", () => window.location.href = "?daily");
casualBtn.addEventListener("click", () => (window.location.href = "?casual"));

window.addEventListener("popstate", renderPage);
renderPage();


({ validSolutions, validGuesses, dailyWord } = await wordDataPromise);
await newGame();
isReady = true;

