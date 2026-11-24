const date = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });

const [answersRes, guessesRes, dailyRes] = await Promise.all([
	fetch("https://cdn.jsdelivr.net/gh/JeremyKGalownia/Wordle-Word-List@main/answer-pool.json"),
	fetch("https://cdn.jsdelivr.net/gh/JeremyKGalownia/Wordle-Word-List@main/valid-guesses.json"),
	fetch(`https://cdn.jsdelivr.net/gh/JeremyKGalownia/Wordle-Word-List@main/daily_${date}.json`),
]);

if (!answersRes.ok || !guessesRes.ok) {
	throw new Error(`Failed to fetch word lists: ${answersRes.status} / ${guessesRes.status}`);
}

if (!dailyRes.ok) {
	throw new Error(`Failed to fetch daily word: ${dailyRes.status}`);
}

const [validAnswers, guessList, dailyData] = await Promise.all([answersRes.json(), guessesRes.json(), dailyRes.json()]);

if (!Array.isArray(validAnswers) || !Array.isArray(guessList) || !validAnswers.length) {
	throw new Error("Invalid word list data.");
}

const dailyWord = (typeof dailyData === "string" ? dailyData : dailyData?.word || "").toLowerCase();
const validGuesses = new Set([...validAnswers, ...guessList].map((w) => w.toLowerCase()));
const grid = document.getElementById("grid");
const keyboard = document.getElementById("keyboard");
const keyQueue = [];

if (!grid || !keyboard) {
	throw new Error("Could not find #grid or #keyboard.");
}

const priority = { absent: 1, present: 2, correct: 3 };
const states = ["correct", "present", "absent"];
const symbols = { correct: "🟩", present: "🟨", absent: "⬛" };

let isProcessingQueue = false;
let currentCol = 0;
let currentRow = 0;
let targetWord = "";
let typedWord = "";
let pattern = "";
let isAnimating = false;

function constructGrid() {
	const fragment = document.createDocumentFragment();
	for (let r = 0; r < 6; r++) {
		const row = document.createElement("div");
		row.className = "row";
		for (let c = 0; c < 5; c++) {
			const cell = document.createElement("div");
			cell.className = "cell";
			cell.dataset.col = c;
			cell.dataset.row = r;
			row.appendChild(cell);
		}
		fragment.appendChild(row);
	}
	grid.replaceChildren(fragment);
}

function resetGrid() {
	grid.querySelectorAll(".row").forEach((row) => {
		row.classList.remove("flip");
		row.querySelectorAll(".cell").forEach((cell) => {
			cell.replaceChildren();
			cell.className = "cell";
		});
	});
}

function resetKeyboard() {
	keyboard.querySelectorAll(".key").forEach((key) => {
		key.classList.remove(...states);
	});
}

function getCell(col, row) {
	return grid.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
}

function setCellState(col, row, state) {
	getCell(col, row)?.classList.add(state);
}

function setCellActive(col, row) {
	if (col >= 5 || row >= 6) return;
	grid.querySelector(".cell.active")?.classList.remove("active");
	setCellState(col, row, "active");
}

function updateKeyboardKey(letter, state) {
	const key = keyboard.querySelector(`[data-key="${letter.toUpperCase()}"]`);
	if (!key) return;
	const currentState = states.find((s) => key.classList.contains(s));
	if (!currentState || priority[state] > priority[currentState]) {
		key.classList.remove(...states);
		key.classList.add(state);
	}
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

function constructKeyboard() {
	const rows = [[..."QWERTYUIOP"], [..."ASDFGHJKL"], ["ENTER", ..."ZXCVBNM", "BACKSPACE"]];

	keyboard.innerHTML = rows
		.map(
			(row) =>
				`<div class="row">${row
					.map(
						(key) =>
							`<button class="key" data-key="${key}">${
								key === "BACKSPACE" ? "⌫"
								: key === "ENTER" ? "⏎"
								: key
							}</button>`,
					)
					.join("")}</div>`,
		)
		.join("");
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
	if (isAnimating) return;
	const keyF = key.toLowerCase();

	if (/^[a-z]$/.test(keyF)) {
		if (currentCol >= 5) return;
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

	const mode = new URLSearchParams(window.location.search).get("mode");
	targetWord =
		mode === "daily" && dailyWord.length === 5 ?
			dailyWord
		:	validAnswers[Math.floor(Math.random() * validAnswers.length)].toLowerCase();

	setCellActive(currentCol, currentRow);
	isAnimating = false;
}

function renderPage() {
	const params = new URLSearchParams(window.location.search);
	const mode = params.get("mode");
}

function navigateTo(url) {
	history.pushState({}, "", url);
	renderPage();
}

constructGrid();
constructKeyboard();
newGame();

keyboard.addEventListener("click", (event) => {
	const key = event.target.closest(".key");
	if (key) enqueueKey(key.dataset.key);
});

document.addEventListener("keydown", (event) => {
	if (event.ctrlKey || event.metaKey || event.altKey) return;
	const key = event.key;
	if (!/^[a-z]$/i.test(key) && key !== "Backspace" && key !== "Enter") {
		return;
	}
	keyboard.querySelector(`[data-key="${key.toUpperCase()}"]`)?.classList.add("active");
	enqueueKey(key);
});

document.addEventListener("keyup", (event) => {
	keyboard.querySelector(`[data-key="${event.key.toUpperCase()}"]`)?.classList.remove("active");
});

document.addEventListener("click", (e) => {
	const link = e.target.closest("[data-link]");
	if (link) {
		e.preventDefault();
		if (typeof navigateTo === "function") {
			navigateTo(link.getAttribute("href"));
		}
	}
});

window.addEventListener("popstate", renderPage);
renderPage();
