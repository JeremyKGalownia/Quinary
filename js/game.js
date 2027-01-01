import { validSolutions, validGuesses, dailyWords } from './data.js';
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
	showGuessError,
} from './grid.js';

import { initKeyboard, resetKeyboard, setKeyState } from './keyboard.js';
import { createTimer } from './timer.js';
import { getGameStats, recordGame } from './stats.js';
import { closeResults, displayResults } from './results.js';
import { xor } from './checker.js';
import { setActions } from './options.js';

const settings = {
	showTimer: true,
	speedrun: false,
	movePosition: true,
	hardcore: false,
	storeHistory: true,
	serviceWorker: true,
};

const rootData = document.documentElement.dataset;
const keyQueue = [];
const guessPatternMap = { correct: '🟩', present: '🟨', absent: '⬛' };

const guessData = [];
let allStats;
let mode;
let puzzleDate = null;
let progressKey = '';
let timer = null;
let animController = null;
let keyQueuePromise = null;
let restoreAnimationPromise = null;
let gameRouteActive = false;
let isAnimating = false;
let isPlaying = true;
let gameStatus = 'playing';
let hardcoreRun = false;
let timerWasRunning = false;
let targetWord = '';
let typedWord = Array(5);
let guessPattern = '';
let currentCol = 0;
let currentRow = 0;
let scrambledSolutions = [];
let solutionIndex = 0;

function setHardcoreRun(value) {
	hardcoreRun = value;
}

function setHardcoreEnabled(enabled) {
	if (!gameRouteActive || gameStatus !== 'playing') return;
	if (!enabled) setHardcoreRun(false);
	else if (guessData.length <= 1) setHardcoreRun(true);

	saveGameProgress();
}

function saveGameProgress() {
	if (!gameRouteActive || !targetWord || (mode === 'infinite' && gameStatus !== 'playing')) return;

	const saved = {
		date: mode === 'daily' ? puzzleDate : undefined,
		target: targetWord,
		guessData: [...guessData],
		currentGuess: typedWord,
		currentCol,
		elapsedMs: timer.getTimeMs(),
		status: gameStatus,
		hardcore: hardcoreRun,
	};

	try {
		localStorage.setItem(progressKey, btoa(xor(JSON.stringify(saved))));
	} catch {}
}

function getGameProgress(key) {
	try {
		const stored = JSON.parse(xor(atob(localStorage.getItem(key))));
		if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return;
		return stored;
	} catch {
		return;
	}
}

function getDailyStatus(date) {
	const key = date === new Date().toLocaleDateString('en-CA') ? 'daily_progress' : `daily_${date}_progress`;
	const saved = getGameProgress(key);
	if (!saved || saved.date !== date) return null;
	if (saved.status === 'won' || saved.status === 'lost') return saved.status;

	const started =
		(Array.isArray(saved.guessData) && saved.guessData.length > 0) ||
		(Array.isArray(saved.currentGuess) && saved.currentGuess.some(Boolean));
	return started ? 'playing' : null;
}

function restoreGameProgress() {
	let progress;
	try {
		progress = getGameProgress(progressKey);
	} catch {
		return { ok: false };
	}

	const status = progress?.status ?? 'playing';
	let previousGuessTime = -1;
	const validGuessData =
		Array.isArray(progress?.guessData) &&
		progress.guessData.length <= 6 &&
		progress.guessData.every((entry) => {
			if (
				typeof entry?.word !== 'string' ||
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
		typeof progress.target !== 'string' ||
		!/^[a-z]{5}$/i.test(progress.target) ||
		(mode === 'daily' && progress.date !== puzzleDate) ||
		!['playing', 'won', 'lost'].includes(status) ||
		(status === 'playing' && progress.guessData.length >= 6) ||
		(status === 'won' && progress.guessData.at(-1)?.word.toLowerCase() !== progress.target.toLowerCase()) ||
		(status === 'lost' && progress.guessData.length !== 6) ||
		!Number.isFinite(progress.elapsedMs ?? 0) ||
		(progress.elapsedMs ?? 0) < 0 ||
		(progress.hardcore !== undefined && typeof progress.hardcore !== 'boolean')
	)
		return { ok: false };

	targetWord = progress.target.toLowerCase();
	guessData.length = 0;
	guessData.push(...progress.guessData);
	currentRow = 0;
	currentCol = 0;
	guessPattern = '';
	const savedGuess = Array.isArray(progress.currentGuess) ? progress.currentGuess : [];
	const gridEl = document.getElementById('grid');
	typedWord = Array.from({ length: 5 }, (_, index) =>
		typeof savedGuess[index] === 'string' && /^[a-z]$/i.test(savedGuess[index])
			? savedGuess[index].toLowerCase()
			: null,
	);
	const firstEmpty = typedWord.findIndex((letter) => !letter);
	currentCol = Number.isInteger(progress.currentCol)
		? Math.max(0, Math.min(5, progress.currentCol))
		: firstEmpty === -1
			? 5
			: firstEmpty;
	gameStatus = progress.status ?? 'playing';
	isPlaying = gameStatus === 'playing';

	const savedHardcore = typeof progress.hardcore === 'boolean' ? progress.hardcore : false;
	if (gameStatus !== 'playing') setHardcoreRun(savedHardcore);
	else if (guessData.length <= 1) setHardcoreRun(settings.hardcore);
	else setHardcoreRun(savedHardcore && settings.hardcore);

	timer.setTimeMs(progress.elapsedMs ?? 0);

	const rows = [];

	gridEl.classList.add('no-animate');
	for (const { word: guess } of guessData) {
		const row = currentRow++;
		const result = scoreGuess(guess.toLowerCase(), targetWord);
		rows.push(row);
		for (let col = 0; col < 5; col++) {
			setCellCharacter(row, col, guess[col], false);
			setCellState(row, col, result[col]);
			setKeyState(guess[col].toUpperCase(), result[col]);
			guessPattern += guessPatternMap[result[col]] ?? '☒';
		}

		guessPattern += '\n';
	}

	for (let col = 0; col < typedWord.length; col++)
		if (typedWord[col]) setCellCharacter(currentRow, col, typedWord[col]);

	const shouldResumeTimer =
		gameStatus === 'playing' && (typedWord.some(Boolean) || guessData.length > 0 || (progress.elapsedMs ?? 0) > 0);

	if (gameStatus === 'playing') setCellActive(currentRow, Math.min(currentCol, 4));
	else timer.stop();
	if (shouldResumeTimer) timer.start();

	void gridEl.offsetWidth;
	gridEl.classList.remove('no-animate');

	return { ok: true };
}

function scoreGuess(guess, target) {
	const remaining = {};
	const result = Array(5);

	for (let i = 0; i < 5; i++) {
		if (guess[i] === target[i]) result[i] = 'correct';
		else remaining[target[i]] = (remaining[target[i]] || 0) + 1;
	}

	for (let i = 0; i < 5; i++) {
		if (result[i] === 'correct') continue;
		if (remaining[guess[i]] > 0) {
			result[i] = 'present';
			remaining[guess[i]]--;
		} else result[i] = 'absent';
	}

	return result;
}

function enqueuKey(key) {
	if (rootData.ready !== 'true') return;
	keyQueue.push(key);
	proccessKeyQueue();
}

async function proccessKeyQueue() {
	if (keyQueuePromise) return;

	keyQueuePromise = (async () => {
		while (keyQueue.length) await handleKey(keyQueue.shift());
	})().finally(() => {
		keyQueuePromise = null;
		if (keyQueue.length) proccessKeyQueue();
	});
}

function getResults() {
	const rawTimes = guessData?.map(({ elapsedMs }) => elapsedMs) ?? [];
	const times = rawTimes.map((time, index) => time - (index ? rawTimes[index - 1] : 0));
	const letters = guessData.flatMap(({ word }) => [...word.toUpperCase()]);
	return {
		word: targetWord,
		date: mode === 'daily' ? puzzleDate : null,
		guessPattern,
		won: gameStatus === 'won',
		gameMode: mode,
		totalMs: timer.getTimeMs(),
		averageGuessMs: times.length ? times.reduce((sum, time) => sum + time, 0) / times.length : null,
		fastestGuessMs: guessData.length ? Math.min(...times) : null,
		slowestGuessMs: guessData.length ? Math.max(...times) : null,
		firstGuessMs: times[0] ?? null,
		guesses: guessData.length,
		lettersUsed: new Set(letters),
		streak: allStats?.[`${mode}Streak`]?.current,
		hardcore: hardcoreRun,
	};
}

async function handleKey(inputKey) {
	const key = inputKey.toUpperCase();
	if (restoreAnimationPromise) await restoreAnimationPromise;
	if ((gameStatus === 'won' || gameStatus === 'lost') && key === 'ENTER') {
		displayResults(getResults());
		return;
	}
	if (isAnimating || gameStatus !== 'playing' || !isPlaying) return;

	switch (key) {
		case 'ENTER': {
			const word = typedWord.join('').toLowerCase();
			if (word.length < 5) return;

			if (!validGuesses.has(word)) {
				shakeRow(currentRow);
				return;
			}

			const hardcoreError = validateHardcore(typedWord.join(''));
			if (hardcoreError) {
				keyQueue.length = 0;
				showGuessError(hardcoreError);
				isAnimating = true;
				shakeRow(currentRow);
				isAnimating = false;
				return;
			}

			const result = scoreGuess(word, targetWord);

			for (let i = 0; i < 5; i++) {
				guessPattern += guessPatternMap[result[i]] ?? '☒';
				setCellState(currentRow, i, result[i]);
			}

			const oldTypedWord = typedWord.join('').toUpperCase();
			guessData.push({ word, elapsedMs: timer.getTimeMs() });
			guessPattern += '\n';
			currentRow++;
			currentCol = 0;
			typedWord = Array(5);

			const won = word === targetWord;

			if (won || currentRow === 6) {
				gameStatus = won ? 'won' : 'lost';
				isPlaying = false;
				timer.stop();
				if (settings.storeHistory)
					allStats = await recordGame({
						mode,
						puzzleDate,
						gameStatus,
						targetWord,
						guessData,
						elapsedMs: timer.getTimeMs(),
						hardcore: hardcoreRun,
					});
				if (mode === 'infinite')
					try {
						localStorage.removeItem(progressKey);
					} catch {}
			}

			if (mode === 'daily' || !won) saveGameProgress();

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

			if (won || gameStatus === 'lost') {
				displayResults(getResults());
				return;
			}

			setCellActive(currentRow, currentCol);
			break;
		}

		case 'BACKSPACE':
			if (getCellCharacter(currentRow, currentCol)) {
				typedWord[currentCol] = null;
				setCellCharacter(currentRow, currentCol, '');
				saveGameProgress();
				return;
			}

			if (currentCol < 1) return;

			typedWord[currentCol - 1] = null;
			setCellCharacter(currentRow, --currentCol, '');
			setCellActive(currentRow, currentCol);
			saveGameProgress();

			break;

		default:
			if (!/^[a-z]$/i.test(key)) return;
			if (currentCol > 4) currentCol = 4;

			timer.start();
			setCellCharacter(currentRow, currentCol, key);
			typedWord[currentCol] = key.toLowerCase();
			currentCol++;

			if (currentCol <= 4) setCellActive(currentRow, currentCol);
			saveGameProgress();
			break;
	}
}

function validateHardcore(guess) {
	if (rootData.hardcore !== 'true' || !guessData.length) return null;

	const fixed = Array(5);
	const misplaced = Array.from({ length: 5 }, () => new Set());
	const requiredCounts = Object.create(null);

	for (const { word } of guessData) {
		const result = scoreGuess(word, targetWord);
		const rowCounts = Object.create(null);

		for (let i = 0; i < 5; i++) {
			if (result[i] === 'correct') fixed[i] = word[i];
			if (result[i] === 'present') misplaced[i].add(word[i]);
			if (result[i] !== 'absent') rowCounts[word[i]] = (rowCounts[word[i]] || 0) + 1;
		}

		for (const [letter, count] of Object.entries(rowCounts))
			requiredCounts[letter] = Math.max(requiredCounts[letter] || 0, count);
	}

	for (let i = 0; i < 5; i++) {
		if (fixed[i] && guess[i] !== fixed[i]) return 'Keep green letters in their positions';
		if (misplaced[i].has(guess[i])) return 'Move yellow letters to different positions';
	}

	for (const [letter, count] of Object.entries(requiredCounts))
		if ([...guess].filter((character) => character === letter).length < count)
			return 'Use all revealed letters, including duplicates';

	return null;
}

function setSettings(newSettings) {
	if (!newSettings || typeof newSettings !== 'object') return;

	for (const [key, value] of Object.entries(newSettings)) {
		if (!Object.hasOwn(settings, key) || typeof settings[key] !== typeof value) continue;
		settings[key] = value;
	}

	try {
		localStorage.setItem('quinary_settings', JSON.stringify(settings));
	} catch {}
}

function getSettings() {
	return { ...settings };
}

function onSwitch(dir, absolute = false) {
	if (dir === undefined || isAnimating || !isPlaying || !settings.movePosition) return;

	if (absolute) currentCol = Math.max(0, Math.min(4, Number(dir)));
	else if (dir === -1) currentCol = Math.max(0, currentCol - 1);
	else if (dir === 1) currentCol = Math.min(4, currentCol + 1);
	else if (dir === 'start') currentCol = 0;
	else if (dir === 'end') currentCol = 4;
	else return;

	setCellActive(currentRow, currentCol);
}

function initGame(seed) {
	try {
		const settings = JSON.parse(localStorage.getItem('quinary_settings'));
		for (const [setting, value] of Object.entries(settings)) rootData[setting] = value;
	} catch {}
	initKeyboard(enqueuKey, onSwitch);
	initGrid(true, onSwitch);
	setActions(pause, resume);
	scrambledSolutions = getScrambled(seed);
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'hidden') pause();
		else resume();
	});
	window.addEventListener('blur', pause);
	window.addEventListener('focus', resume);
	window.addEventListener('pagehide', saveGameProgress);
}

function pause() {
	if (rootData.paused !== 'true') timerWasRunning = timer?.isRunning() ?? false;
	timer?.stop();
	saveGameProgress();
	rootData.paused = 'true';
}

function resume() {
	if (document.visibilityState !== 'visible') return;
	if (timerWasRunning && isPlaying && gameStatus === 'playing') timer?.start();
	timerWasRunning = false;
	rootData.paused = 'false';
}

function getScrambled(seed) {
	let h = 2166136261 >>> 0;
	const str = String(seed);
	for (let i = 0; i < str.length; i++) {
		h ^= str.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}

	const rng = () => {
		h |= 0;
		h = (h + 0x6d2b79f5) | 0;
		let t = Math.imul(h ^ (h >>> 15), 1 | h);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};

	const arr = [...validSolutions];
	for (let i = arr.length - 1; i > 0; i--) {
		const j = Math.floor(rng() * (i + 1));
		[arr[i], arr[j]] = [arr[j], arr[i]];
	}

	return arr;
}

async function newGame(gamemode, forcedDate = null, shouldFade = false) {
	closeResults();
	await stopGame(shouldFade);

	targetWord = '';
	mode = gamemode;
	puzzleDate = gamemode === 'daily' ? (forcedDate ?? new Date().toLocaleDateString('en-CA')) : null;
	allStats = await getGameStats();
	progressKey =
		gamemode === 'daily' && puzzleDate !== new Date().toLocaleDateString('en-CA')
			? `daily_${puzzleDate}_progress`
			: `${gamemode}_progress`;

	isPlaying = true;
	gameStatus = 'playing';
	setHardcoreRun(settings.hardcore);
	guessData.length = 0;
	typedWord = Array(5);
	guessPattern = '';
	currentCol = 0;
	currentRow = 0;
	resetKeyboard();
	resetGrid();

	timer = createTimer({ displayEl: document.getElementById('time') });
	gameRouteActive = true;

	const restored = restoreGameProgress();

	if (restored.ok && shouldFade && gameStatus === 'playing') {
		const gridEl = document.getElementById('grid');
		gridEl.classList.remove('restoring');
		gridEl.classList.add('restoring');
		try {
			const fades = gridEl
				.getAnimations({ subtree: true })
				.filter((animation) => animation.animationName === 'fade-cells');
			await Promise.all(fades.map((animation) => animation.finished.catch(() => {})));
		} finally {
			gridEl.classList.remove('restoring');
		}
	}

	if (restored.ok && gameStatus !== 'playing') return getResults();
	if (restored.ok) return;

	if (gamemode === 'daily') targetWord = dailyWords[puzzleDate];
	else {
		if (solutionIndex >= scrambledSolutions.length) {
			solutionIndex = 0;
			scrambledSolutions = getScrambled(crypto.randomUUID());
			new URL(window.location.href).searchParams.delete('seed');
		}
		targetWord = scrambledSolutions[solutionIndex++];
	}
	if (!targetWord) throw new Error('Unable to select a target word.');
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

const progressKeyPattern = /^(?:daily|infinite|daily_\d{4}-\d{2}-\d{2})_progress$/;

function progressKeys() {
	try {
		return Object.keys(localStorage).filter((key) => progressKeyPattern.test(key));
	} catch {
		return [];
	}
}

function clearProgress() {
	for (const key of progressKeys())
		try {
			localStorage.removeItem(key);
		} catch {}
}

function exportProgress() {
	const progress = {};
	for (const key of progressKeys()) {
		const saved = getGameProgress(key);
		if (saved) progress[key] = saved;
	}
	return progress;
}

function importProgress(progress) {
	for (const key of progressKeys())
		try {
			localStorage.removeItem(key);
		} catch {}

	for (const [key, saved] of Object.entries(progress ?? {})) {
		if (!progressKeyPattern.test(key) || !saved || typeof saved !== 'object' || Array.isArray(saved)) continue;
		try {
			localStorage.setItem(key, btoa(xor(JSON.stringify(saved))));
		} catch {}
	}
}

export {
	getDailyStatus,
	clearProgress,
	exportProgress,
	importProgress,
	initGame,
	newGame,
	stopGame,
	setSettings,
	getSettings,
	setHardcoreEnabled,
};
