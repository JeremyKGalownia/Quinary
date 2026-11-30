const content = document.getElementById("statistics-results");
const filters = [...document.querySelectorAll("[data-stat-filter]")];
let activeFilter = "all";

function readHistory() {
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

function median(values) {
	if (!values.length) return null;
	const sorted = [...values].sort((a, b) => a - b);
	const middle = Math.floor(sorted.length / 2);
	return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function formatDuration(ms) {
	if (!Number.isFinite(ms) || ms < 0) return "—";
	const seconds = Math.round(ms / 1000);
	const hours = Math.floor(seconds / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	const remaining = seconds % 60;
	if (hours) return `${hours}h ${minutes}m`;
	return `${minutes}:${String(remaining).padStart(2, "0")}`;
}

function formatSeconds(ms) {
	return Number.isFinite(ms) && ms >= 0 ? `${(ms / 1000).toFixed(2)}s` : "—";
}

function getGuessTimes(game) {
	const values = (game.guessData ?? []).map((entry) => entry?.elapsedMs);
	if (!values.length || !values.every((time, i) => Number.isFinite(time) && time > 0 && (i === 0 || time >= values[i - 1]))) {
		return [];
	}
	return values.map((time, i) => time - (i ? values[i - 1] : 0));
}

function element(tag, className, value) {
	const node = document.createElement(tag);
	if (className) node.className = className;
	if (value !== undefined) node.textContent = value;
	return node;
}

function statSection(title, stats) {
	const section = element("section", "statistics-section");
	section.append(element("h2", "statistics-section-title", title));
	const grid = element("div", "statistics-grid");
	for (const [label, value, detail] of stats) {
		const card = element("div", "statistics-card");
		card.append(element("span", "statistics-label", label));
		card.append(element("strong", "statistics-value", value));
		if (detail) card.append(element("small", "statistics-detail", detail));
		grid.append(card);
	}
	section.append(grid);
	return section;
}

function barSection(title, items, formatter = (value) => String(value)) {
	const section = element("section", "statistics-section");
	section.append(element("h2", "statistics-section-title", title));
	const list = element("div", "statistics-bars");
	const max = Math.max(1, ...items.map((item) => item.value));
	for (const item of items) {
		const row = element("div", "statistics-bar-row");
		row.append(element("span", "statistics-bar-label", item.label));
		const track = element("div", "statistics-bar-track");
		const fill = element("div", "statistics-bar-fill");
		fill.style.width = `${(item.value / max) * 100}%`;
		track.append(fill);
		row.append(track, element("span", "statistics-bar-value", formatter(item.value)));
		list.append(row);
	}
	section.append(list);
	return section;
}

function countWords(games, getWord) {
	const counts = new Map();
	for (const game of games) {
		const word = getWord(game)?.toUpperCase();
		if (word) counts.set(word, (counts.get(word) ?? 0) + 1);
	}
	return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function getStreaks(games) {
	let current = 0;
	let best = 0;
	for (const game of games) {
		if (game.status === "won") {
			current++;
			best = Math.max(best, current);
		} else {
			current = 0;
		}
	}
	return { current, best };
}

function getDailyStreaks(games) {
	const daily = [...games].filter((game) => /^\d{4}-\d{2}-\d{2}$/.test(game.date ?? "")).sort((a, b) => a.date.localeCompare(b.date));
	let run = 0;
	let best = 0;
	let previous = null;
	for (const game of daily) {
		const day = Date.parse(`${game.date}T00:00:00Z`);
		if (game.status === "won") run = previous !== null && day - previous === 86400000 ? run + 1 : 1;
		else run = 0;
		best = Math.max(best, run);
		previous = day;
	}

	const byDate = new Map(daily.map((game) => [game.date, game]));
	const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
	let cursor = Date.parse(`${today}T00:00:00Z`);
	if (!byDate.has(today)) cursor -= 86400000;
	let current = 0;
	while (true) {
		const date = new Date(cursor).toISOString().slice(0, 10);
		if (byDate.get(date)?.status !== "won") break;
		current++;
		cursor -= 86400000;
	}
	return { current, best };
}

function renderStatistics(filter = activeFilter) {
	activeFilter = filter;
	const history = readHistory();
	const games = (filter === "daily" ? history.daily : filter === "infinite" ? history.infinite : [...history.daily, ...history.infinite])
		.filter((game) => game && (game.status === "won" || game.status === "lost"))
		.sort((a, b) => (a.completedAt ?? a.date ?? "").localeCompare(b.completedAt ?? b.date ?? ""));

	filters.forEach((button) => button.classList.toggle("active", button.dataset.statFilter === filter));
	content.replaceChildren();

	if (!games.length) {
		content.append(element("p", "statistics-empty", "Complete a game to start building your statistics."));
		return;
	}

	const wins = games.filter((game) => game.status === "won");
	const losses = games.length - wins.length;
	const guessCounts = games.map((game) => (game.guessData ?? []).length);
	const totalGuesses = guessCounts.reduce((sum, value) => sum + value, 0);
	const solveTimes = games.map((game) => game.elapsedMs).filter((time) => Number.isFinite(time) && time > 0);
	const guessTimes = games.flatMap(getGuessTimes);
	const totalTime = solveTimes.reduce((sum, time) => sum + time, 0);
	const streaks = getStreaks(games);
	const dailyStreaks = getDailyStreaks(filter === "all" ? history.daily : filter === "daily" ? games : []);
	const hardcoreGames = games.filter((game) => game.hardcore === true);
	const hardcoreWins = hardcoreGames.filter((game) => game.status === "won");
	const winRate = wins.length / games.length * 100;
	const average = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
	const formatRate = (count, total) => total ? `${(count / total * 100).toFixed(1)}%` : "—";
	const formatDecimal = (value, suffix = "") => Number.isFinite(value) ? `${value.toFixed(2)}${suffix}` : "—";

	content.append(statSection("Overview", [
		["Games played", String(games.length)],
		["Wins", String(wins.length)],
		["Losses", String(losses)],
		["Win rate", `${winRate.toFixed(1)}%`],
		["Current win streak", String(streaks.current)],
		["Best win streak", String(streaks.best)],
	]));

	content.append(statSection("Guessing", [
		["Average guesses", formatDecimal(average(guessCounts))],
		["Median guesses", formatDecimal(median(guessCounts))],
		["Average guesses on wins", formatDecimal(average(wins.map((game) => (game.guessData ?? []).length)))],
		["Average guesses on losses", formatDecimal(average(games.filter((game) => game.status === "lost").map((game) => (game.guessData ?? []).length)))],
		["Total guesses", String(totalGuesses)],
		["Unique words guessed", String(new Set(games.flatMap((game) => (game.guessData ?? []).map((entry) => typeof entry === "string" ? entry : entry.word).filter(Boolean))).size)],
	]));

	const distribution = Array.from({ length: 6 }, (_, index) => ({
		label: `${index + 1} guesses`,
		value: wins.filter((game) => (game.guessData ?? []).length === index + 1).length,
	}));
	distribution.push({ label: "Unsolved", value: losses });
	content.append(barSection("Guess distribution", distribution, String));

	const winTimes = wins.map((game) => game.elapsedMs).filter((time) => Number.isFinite(time) && time > 0);
	const lossTimes = games.filter((game) => game.status === "lost").map((game) => game.elapsedMs).filter((time) => Number.isFinite(time) && time > 0);
	content.append(statSection("Solve times", [
		["Total play time", formatDuration(totalTime)],
		["Average solve", formatDuration(average(solveTimes))],
		["Median solve", formatDuration(median(solveTimes))],
		["Fastest solve", formatDuration(solveTimes.length ? Math.min(...solveTimes) : null)],
		["Slowest solve", formatDuration(solveTimes.length ? Math.max(...solveTimes) : null)],
		["Average winning time", formatDuration(average(winTimes))],
		["Average losing time", formatDuration(average(lossTimes))],
	]));

	content.append(statSection("Individual guess times", [
		["Timed guesses", String(guessTimes.length)],
		["Average guess", formatSeconds(average(guessTimes))],
		["Median guess", formatSeconds(median(guessTimes))],
		["Fastest guess", formatSeconds(guessTimes.length ? Math.min(...guessTimes) : null)],
		["Slowest guess", formatSeconds(guessTimes.length ? Math.max(...guessTimes) : null)],
	]));
	const timesByAttempt = Array.from({ length: 6 }, () => []);
	for (const game of games) getGuessTimes(game).forEach((time, index) => timesByAttempt[index]?.push(time));
	content.append(statSection("Average time by guess", timesByAttempt.map((values, index) => [
		`Guess ${index + 1}`,
		formatSeconds(average(values)),
		`${values.length} timed games`,
	])));

	const guessWords = countWords(games, (game) => (game.guessData ?? []).map((entry) => typeof entry === "string" ? entry : entry.word).at(-1));
	const allGuessWords = countWords(games.flatMap((game) => (game.guessData ?? []).map((entry) => ({ word: typeof entry === "string" ? entry : entry.word }))), (entry) => entry.word);
	const openers = new Map();
	for (const game of games) {
		const first = game.guessData?.[0];
		const word = (typeof first === "string" ? first : first?.word)?.toUpperCase();
		if (!word) continue;
		const stat = openers.get(word) ?? { played: 0, wins: 0 };
		stat.played++;
		if (game.status === "won") stat.wins++;
		openers.set(word, stat);
	}
	const sortedOpeners = [...openers].sort((a, b) => (b[1].wins / b[1].played) - (a[1].wins / a[1].played) || b[1].played - a[1].played);
	const favoriteOpener = [...openers].sort((a, b) => b[1].played - a[1].played || a[0].localeCompare(b[0]))[0];
	const commonGuess = allGuessWords[0];
	const commonLastGuess = guessWords[0];
	const targets = countWords(games, (game) => game.target);
	const bestOpener = sortedOpeners.find((entry) => entry[1].played >= 2) ?? sortedOpeners[0];
	content.append(statSection("Word habits", [
		["Favorite opening word", favoriteOpener?.[0] ?? "—", favoriteOpener ? `${favoriteOpener[1].played} uses` : ""],
		["Best opening word", bestOpener?.[0] ?? "—", bestOpener ? `${formatRate(bestOpener[1].wins, bestOpener[1].played)} wins · ${bestOpener[1].played} plays` : ""],
		["Most-guessed word", commonGuess?.[0] ?? "—", commonGuess ? `${commonGuess[1]} guesses` : ""],
		["Most common final guess", commonLastGuess?.[0] ?? "—", commonLastGuess ? `${commonLastGuess[1]} games` : ""],
		["Most common answer", targets[0]?.[0] ?? "—", targets[0] ? `${targets[0][1]} games` : ""],
	]));

	const letterCounts = new Map(Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ", (letter) => [letter, 0]));
	for (const game of games) {
		for (const entry of game.guessData ?? []) {
			const word = (typeof entry === "string" ? entry : entry.word ?? "").toUpperCase();
			for (const letter of word) if (letterCounts.has(letter)) letterCounts.set(letter, letterCounts.get(letter) + 1);
		}
	}
	const letters = [...letterCounts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
	const usedLetters = letters.filter((entry) => entry[1] > 0);
	content.append(statSection("Letters", [
		["Different letters used", String(usedLetters.length)],
		["Most-used letter", usedLetters[0]?.[0] ?? "—", usedLetters[0] ? `${usedLetters[0][1]} uses` : ""],
		["Least-used letter", usedLetters.at(-1)?.[0] ?? "—", usedLetters.at(-1) ? `${usedLetters.at(-1)[1]} uses` : ""],
	]));
	content.append(barSection("Letter frequency", usedLetters.slice(0, 10).map(([letter, value]) => ({ label: letter, value })))); 

	content.append(statSection("Hardcore", [
		["Qualified games", String(hardcoreGames.length)],
		["Hardcore wins", String(hardcoreWins.length)],
		["Hardcore losses", String(hardcoreGames.length - hardcoreWins.length)],
		["Hardcore win rate", formatRate(hardcoreWins.length, hardcoreGames.length)],
		["Average guesses", formatDecimal(average(hardcoreGames.map((game) => (game.guessData ?? []).length)))],
	]));

	if (filter !== "infinite") {
		content.append(statSection("Daily", [
			["Daily games played", String(history.daily.length)],
			["Daily wins", String(history.daily.filter((game) => game.status === "won").length)],
			["Daily win rate", formatRate(history.daily.filter((game) => game.status === "won").length, history.daily.length)],
			["Current daily streak", String(dailyStreaks.current)],
			["Best daily streak", String(dailyStreaks.best)],
		]));
	}

	if (filter !== "daily") {
		const infinite = filter === "all" ? history.infinite : games;
		const infiniteWins = infinite.filter((game) => game.status === "won");
		content.append(statSection("Infinite", [
			["Infinite games played", String(infinite.length)],
			["Infinite wins", String(infiniteWins.length)],
			["Infinite win rate", formatRate(infiniteWins.length, infinite.length)],
			["Average guesses", formatDecimal(average(infinite.map((game) => (game.guessData ?? []).length)))],
		]));
	}
}

filters.forEach((button) => button.addEventListener("click", () => renderStatistics(button.dataset.statFilter)));

function showStatistics() {
	renderStatistics(activeFilter);
}

export { showStatistics };
