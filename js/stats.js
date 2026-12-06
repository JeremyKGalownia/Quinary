import { checksum, verifyChecksum } from "./checker.js";

const xor = (text) =>
	text
		.split("")
		.map((char) => String.fromCharCode(char.charCodeAt(0) ^ 43))
		.join("");

function daysBetweenCalendarDates(date, previousDate) {
	return (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${previousDate}T00:00:00Z`)) / 86400000;
}

async function getGameStats() {
	try {
		const raw = JSON.parse(atob(localStorage.getItem("game_stats_beta")));
		if (!(await verifyChecksum(raw.data, raw.check))) throw new Error("Save was corrupted or tampered with.");

		const stats = JSON.parse(xor(raw.data));

		return {
			daily: Array.isArray(stats?.daily) ? stats.daily : [],
			infinite: Array.isArray(stats?.infinite) ? stats.infinite : [],
			playedStreak: stats?.playedStreak ?? { currentStreak: 0, bestStreak: 0, lastPlayed: null },
			dailyStreak: stats?.dailyStreak ?? { currentStreak: 0, bestStreak: 0, lastPlayed: null },
			infiniteStreak: stats?.infiniteStreak ?? { currentStreak: 0, bestStreak: 0 },
			ok: true,
		};
	} catch {
		return {
			daily: [],
			infinite: [],
			playedStreak: { currentStreak: 0, bestStreak: 0, lastPlayed: null },
			dailyStreak: { currentStreak: 0, bestStreak: 0, lastPlayed: null },
			infiniteStreak: { currentStreak: 0, bestStreak: 0 },
			ok: false,
		};
	}
}

async function recordGame({ mode, puzzleDate, gameStatus, targetWord, guessData, elapsedMs }) {
	const old = await getGameStats();
	const today = new Date().toLocaleDateString("en-CA");
	const date = mode === "daily" ? puzzleDate : today;
	const isCurrentDaily = mode === "daily" && date === today;
	const isWin = gameStatus === "won";

	const daysSinceLastPlayed =
		old.playedStreak.lastPlayed ? daysBetweenCalendarDates(today, old.playedStreak.lastPlayed) : null;

	if (daysSinceLastPlayed === 1) old.playedStreak.currentStreak++;
	else if (daysSinceLastPlayed !== 0) old.playedStreak.currentStreak = 1;

	old.playedStreak.bestStreak = Math.max(old.playedStreak.bestStreak, old.playedStreak.currentStreak);
	old.playedStreak.lastPlayed = today;

	if (mode === "infinite") {
		if (isWin) {
			old.infiniteStreak.currentStreak++;
			old.infiniteStreak.bestStreak = Math.max(old.infiniteStreak.bestStreak, old.infiniteStreak.currentStreak);
		} else old.infiniteStreak.currentStreak = 0;
	} else if (isCurrentDaily) {
		const daysSinceLastDaily =
			old.dailyStreak.lastPlayed ? daysBetweenCalendarDates(today, old.dailyStreak.lastPlayed) : null;

		if (!isWin) old.dailyStreak.currentStreak = 0;
		else if (daysSinceLastDaily === 1) old.dailyStreak.currentStreak++;
		else if (daysSinceLastDaily !== 0) old.dailyStreak.currentStreak = 1;

		old.dailyStreak.bestStreak = Math.max(old.dailyStreak.bestStreak, old.dailyStreak.currentStreak);
		old.dailyStreak.lastPlayed = today;
	}

	const data = {
		date,
		targetWord,
		guessData: [...guessData],
		elapsedMs,
		status: gameStatus,
		completedAt: new Date().toISOString(),
	};

	if (mode === "infinite") old.infinite.push(data);
	else {
		const index = old.daily.findIndex((game) => game.date === date);
		if (index === -1) old.daily.push(data);
		else old.daily[index] = data;
	}

	try {
		const encoded = xor(JSON.stringify(old));
		const check = await checksum(encoded);
		localStorage.setItem("game_stats_beta", btoa(JSON.stringify({ data: encoded, check })));
	} catch {}

	return old;
}

export { getGameStats, recordGame };
