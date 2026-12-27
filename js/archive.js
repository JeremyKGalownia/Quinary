import { dailyWords } from './data.js';
import { getGameStats } from './stats.js';
import { getDailyStatus } from './game.js';
import { closeResults } from './results.js';
import { closeDialog } from './dialog.js';

const panel = document.getElementById('archive-picker');
const grid = document.getElementById('archive-grid');
const monthLabel = document.getElementById('archive-month');
const prevButton = document.getElementById('archive-prev');
const nextButton = document.getElementById('archive-next');
const closeButton = document.getElementById('close-archive');
const openButton = document.getElementById('archive-menu');
const datePicker = document.getElementById('date-picker');

const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dayFormat = new Intl.DateTimeFormat('en-US', {
	month: 'long',
	day: 'numeric',
	year: 'numeric',
	timeZone: 'UTC',
});
const statusLabels = { won: 'won', lost: 'lost', playing: 'in progress' };

let available = new Set();
let firstIndex = 0;
let lastIndex = 0;
let viewYear = 0;
let viewMonth = 0;
let finished = new Map();
let todayKey = '';

function localDateKey() {
	return new Date().toLocaleDateString('en-CA');
}

function isDateKey(value) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '')) return false;
	const date = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function monthIndex(year, month) {
	return year * 12 + month;
}

function keyIndex(key) {
	return monthIndex(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1);
}

function collectAvailable() {
	const keys = Object.entries(dailyWords)
		.filter(([key, word]) => isDateKey(key) && key <= todayKey && typeof word === 'string' && word)
		.map(([key]) => key)
		.sort();

	// const keys = [];
	// const cursor = new Date(`2026-12-27T00:00:00Z`);
	// while (cursor.toISOString().slice(0, 10) <= todayKey) {
	//	keys.push(cursor.toISOString().slice(0, 10));
	//	cursor.setUTCDate(cursor.getUTCDate() + 1);
	// }

	available = new Set(keys);
	firstIndex = keys.length ? keyIndex(keys[0]) : 0;
	lastIndex = keys.length ? keyIndex(keys.at(-1)) : 0;
}

async function loadFinished() {
	const map = new Map();
	try {
		const stats = await getGameStats();
		for (const game of stats?.daily ?? [])
			if (isDateKey(game?.date) && ['won', 'lost'].includes(game.status)) map.set(game.date, game.status);
	} catch {}
	return map;
}

function statusFor(key) {
	return finished.get(key) ?? getDailyStatus(key);
}

function showMonth(year, month) {
	const index = Math.max(firstIndex, Math.min(lastIndex, monthIndex(year, month)));
	viewYear = Math.floor(index / 12);
	viewMonth = index % 12;
}

function render() {
	const first = new Date(Date.UTC(viewYear, viewMonth, 1));
	const dayCount = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
	const current = monthIndex(viewYear, viewMonth);

	monthLabel.textContent = monthFormat.format(first);
	prevButton.disabled = current <= firstIndex;
	nextButton.disabled = current >= lastIndex;

	const cells = [];
	for (let i = 0; i < first.getUTCDay(); i++) {
		const blank = document.createElement('span');
		blank.className = 'archive-blank';
		cells.push(blank);
	}

	for (let day = 1; day <= dayCount; day++) {
		const key = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
		const playable = available.has(key);
		const cell = document.createElement(playable ? 'a' : 'span');
		cell.className = 'archive-day';
		cell.textContent = day;

		if (playable) {
			const status = statusFor(key);
			cell.setAttribute('data-link', '');
			cell.href = key === todayKey ? '#/play?mode=daily' : `#/play?mode=daily&date=${key}`;
			if (status) cell.classList.add(status);
			if (key === todayKey) cell.classList.add('today');
			cell.setAttribute(
				'aria-label',
				`${dayFormat.format(new Date(`${key}T00:00:00Z`))}${status ? `, ${statusLabels[status]}` : ''}`,
			);
		} else {
			cell.classList.add('unavailable');
			cell.setAttribute('aria-hidden', 'true');
		}

		cells.push(cell);
	}

	grid.replaceChildren(...cells);
}

async function openArchive() {
	await closeResults();
	todayKey = localDateKey();
	collectAvailable();

	const requested = new URLSearchParams(location.hash.split('?')[1] ?? '').get('date');
	const anchor = available.has(requested) ? requested : todayKey;
	showMonth(Number(anchor.slice(0, 4)), Number(anchor.slice(5, 7)) - 1);

	finished = await loadFinished();
	render();
	if (!panel.open) panel.showModal();
}

function closeArchive() {
	return closeDialog(panel);
}

openButton.addEventListener('click', openArchive);
closeButton.addEventListener('click', closeArchive);

prevButton.addEventListener('click', () => {
	showMonth(viewYear, viewMonth - 1);
	render();
});

nextButton.addEventListener('click', () => {
	showMonth(viewYear, viewMonth + 1);
	render();
});

grid.addEventListener('click', (event) => {
	if (event.target.closest('a.archive-day')) closeArchive();
});

panel.addEventListener('click', (event) => {
	const rect = panel.getBoundingClientRect();
	const isInDialog =
		event.clientX >= rect.left &&
		event.clientX <= rect.right &&
		event.clientY >= rect.top &&
		event.clientY <= rect.bottom;

	if (!isInDialog) closeArchive();
});

panel.addEventListener('cancel', (event) => {
	event.preventDefault();
	closeArchive();
});

panel.addEventListener('close', () => {
	panel.classList.remove('closing');
	openButton.blur();
});
monthLabel.addEventListener('click', () => {
	datePicker.showPicker();
	datePicker.focus();
});

datePicker.addEventListener('change', () => {
	const vals = datePicker.value.split('-');
	showMonth(vals[0], vals[1] - 1);
	render();
});

export { openArchive, closeArchive };
