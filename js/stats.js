import { checksum, verifyChecksum, xor } from "./checker.js";

function getLocalDateKey(date = new Date()) {
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function isDateKey(value) {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? "")) return false;
	const date = new Date(`${value}T00:00:00Z`);
	return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function daysBetweenCalendarDates(date, previousDate) {
	return (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${previousDate}T00:00:00Z`)) / 86400000;
}

function getGameDate(game) {
	if (isDateKey(game?.date)) return game.date;
	const completedDate = typeof game?.completedAt === "string" ? game.completedAt.slice(0, 10) : null;
	return isDateKey(completedDate) ? completedDate : null;
}

function latestGameDate(games, predicate = () => true, sortByDate = false) {
	const matching = games.filter((game) => game && predicate(game));
	matching.sort((a, b) => {
		const aKey = sortByDate ? (getGameDate(a) ?? "") : (a.completedAt ?? getGameDate(a) ?? "");
		const bKey = sortByDate ? (getGameDate(b) ?? "") : (b.completedAt ?? getGameDate(b) ?? "");
		return String(aKey).localeCompare(String(bKey));
	});
	return matching.length ? getGameDate(matching.at(-1)) : null;
}

function getCount(value) {
	return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function normalizeStreak(saved, lastField, derivedDate) {
	const current = getCount(saved?.current);
	return {
		current,
		best: Math.max(current, getCount(saved?.best)),
		[lastField]: isDateKey(saved?.[lastField]) ? saved[lastField] : derivedDate,
	};
}

function createEmptyStats(ok = false) {
	return {
		daily: [],
		infinite: [],
		playedStreak: { current: 0, best: 0, lastPlayed: null },
		dailyStreak: { current: 0, best: 0, lastWon: null },
		infiniteStreak: { current: 0, best: 0, lastWon: null },
		winStreak: { current: 0, best: 0, lastWon: null },
		ok,
	};
}

function normalizeStats(saved) {
	const daily = Array.isArray(saved?.daily) ? saved.daily : [];
	const infinite = Array.isArray(saved?.infinite) ? saved.infinite : [];
	const allGames = [...daily, ...infinite];
	const wins = (game) => game?.status === "won";
	const today = getLocalDateKey();

	const stats = {
		...saved,
		daily,
		infinite,
		playedStreak: normalizeStreak(saved?.playedStreak, "lastPlayed", latestGameDate(allGames)),
		dailyStreak: normalizeStreak(saved?.dailyStreak, "lastWon", latestGameDate(daily, wins, true)),
		infiniteStreak: normalizeStreak(saved?.infiniteStreak, "lastWon", latestGameDate(infinite, wins)),
		winStreak: normalizeStreak(saved?.winStreak, "lastWon", latestGameDate(allGames, wins)),
	};

	if (stats.playedStreak.lastPlayed && daysBetweenCalendarDates(today, stats.playedStreak.lastPlayed) > 1)
		stats.playedStreak.current = 0;

	if (stats.dailyStreak.lastWon && daysBetweenCalendarDates(today, stats.dailyStreak.lastWon) > 1)
		stats.dailyStreak.current = 0;

	return stats;
}

async function saveGameStats(stats) {
	const { ...data } = stats;
	const encoded = xor(JSON.stringify(data));
	const check = await checksum(encoded);
	localStorage.setItem("game_stats", btoa(JSON.stringify({ data: encoded, check })));
}

async function getGameStats() {
	try {
		const saved = localStorage.getItem("game_stats");
		if (!saved) return createEmptyStats();

		const raw = JSON.parse(atob(saved));
		if (!raw || typeof raw.data !== "string" || !(await verifyChecksum(raw.data, raw.check)))
			throw new Error("Save was corrupted or tampered with.");

		const stored = JSON.parse(xor(raw.data));
		if (!stored || typeof stored !== "object" || Array.isArray(stored)) throw new Error("Invalid save data.");

		const stats = normalizeStats(stored);
		const streakKeys = ["playedStreak", "dailyStreak", "infiniteStreak", "winStreak"];
		const needsUpdate = streakKeys.some((key) => JSON.stringify(stored[key] ?? null) !== JSON.stringify(stats[key]));

		if (needsUpdate)
			try {
				await saveGameStats(stats);
			} catch {}

		return { ...stats, ok: true };
	} catch {
		return createEmptyStats();
	}
}

async function recordGame({ mode, puzzleDate, gameStatus, targetWord, guessData, elapsedMs, hardcore = false }) {
	const old = await getGameStats();
	const today = getLocalDateKey();
	const date = mode === "daily" ? puzzleDate : today;
	const isCurrentDaily = mode === "daily" && date === today;
	const isWin = gameStatus === "won";
	const affectsStreaks = mode === "infinite" || isCurrentDaily;

	if (affectsStreaks) {
		const daysSinceLastPlayed =
			old.playedStreak.lastPlayed ? daysBetweenCalendarDates(today, old.playedStreak.lastPlayed) : null;

		if (daysSinceLastPlayed === 1) old.playedStreak.current++;
		else if (daysSinceLastPlayed !== 0) old.playedStreak.current = 1;

		old.playedStreak.best = Math.max(old.playedStreak.best, old.playedStreak.current);
		old.playedStreak.lastPlayed = today;

		if (isWin) {
			old.winStreak.current++;
			old.winStreak.best = Math.max(old.winStreak.current, old.winStreak.best);
			old.winStreak.lastWon = today;
		} else old.winStreak.current = 0;
	}

	if (mode === "infinite") {
		if (isWin) {
			old.infiniteStreak.current++;
			old.infiniteStreak.best = Math.max(old.infiniteStreak.best, old.infiniteStreak.current);
			old.infiniteStreak.lastWon = today;
		} else old.infiniteStreak.current = 0;
	} else if (isCurrentDaily) {
		if (isWin) {
			const daysSinceLastDailyWin =
				old.dailyStreak.lastWon ? daysBetweenCalendarDates(date, old.dailyStreak.lastWon) : null;

			if (daysSinceLastDailyWin === 1) old.dailyStreak.current++;
			else if (daysSinceLastDailyWin === 0) old.dailyStreak.current = Math.max(1, old.dailyStreak.current);
			else old.dailyStreak.current = 1;

			old.dailyStreak.lastWon = date;
		} else old.dailyStreak.current = 0;

		old.dailyStreak.best = Math.max(old.dailyStreak.best, old.dailyStreak.current);
	}

	const data = {
		date,
		targetWord,
		guessData: [...guessData],
		elapsedMs,
		status: gameStatus,
		hardcore: hardcore === true,
		completedAt: new Date().toISOString(),
	};

	if (mode === "infinite") old.infinite.push(data);
	else {
		const index = old.daily.findIndex((game) => game.date === date);
		if (index === -1) old.daily.push(data);
		else old.daily[index] = data;
	}

	try {
		await saveGameStats(old);
	} catch {}

	return old;
}

function isValidGame(game) {
	return (
		!!game &&
		typeof game === "object" &&
		typeof game.targetWord === "string" &&
		/^[a-z]{5}$/i.test(game.targetWord) &&
		["won", "lost"].includes(game.status) &&
		Number.isFinite(game.elapsedMs) &&
		getGameDate(game) !== null &&
		Array.isArray(game.guessData) &&
		game.guessData.length >= 1 &&
		game.guessData.length <= 6 &&
		game.guessData.every(
			(entry) => typeof entry?.word === "string" && /^[a-z]{5}$/i.test(entry.word) && Number.isFinite(entry.elapsedMs),
		)
	);
}

async function exportGameStats() {
	const { ok, ...stats } = await getGameStats();
	return stats;
}

function parseGameStats(raw) {
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;

	return normalizeStats({
		daily: Array.isArray(raw.daily) ? raw.daily.filter(isValidGame) : [],
		infinite: Array.isArray(raw.infinite) ? raw.infinite.filter(isValidGame) : [],
		playedStreak: raw.playedStreak,
		dailyStreak: raw.dailyStreak,
		infiniteStreak: raw.infiniteStreak,
		winStreak: raw.winStreak,
	});
}

export { getGameStats, recordGame, exportGameStats, parseGameStats, saveGameStats };
