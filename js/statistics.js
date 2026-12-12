import { getGameStats } from "./stats.js";

const content = document.getElementById("statistics-results");
const filters = [...document.querySelectorAll("[data-stat-filter]")];

const filterOrder = ["all", "daily", "infinite"];
let activeFilter = "all";
const oldWidth = {};

async function renderContent(filter) {
	const stats = await getGameStats();
	if (filter !== activeFilter) return;
	content.replaceChildren();

	const games = (
		filter === "daily" ? stats.daily
		: filter === "infinite" ? stats.infinite
		: [...stats.daily, ...stats.infinite])
		.filter((game) => game && (game.status === "won" || game.status === "lost"))
		.sort((a, b) => (a.completedAt ?? a.date ?? "").localeCompare(b.completedAt ?? b.date ?? ""));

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
	const winRate = (wins.length / games.length) * 100;

	const average = (values) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null);
	const formatRate = (count, total) => (total ? `${((count / total) * 100).toFixed(1)}%` : "-");
	const formatDecimal = (value, suffix = "") => (Number.isFinite(value) ? `${value.toFixed(2)}${suffix}` : "-");

	const streakCards = (label, streak, lastLabel, lastDate) => [
		[`Current ${label}`, String(streak.current ?? 0), `Best: ${streak.best ?? 0}`],
		[lastLabel, formatDate(lastDate)],
	];

	const overview = [
		["Games played", String(games.length)],
		["Wins", String(wins.length)],
		["Losses", String(losses)],
		["Win rate", `${winRate.toFixed(1)}%`],
	];

	if (filter === "all") {
		overview.push(
			...streakCards("win streak", stats.winStreak, "Last won", stats.winStreak.lastWon),
			...streakCards("play streak", stats.playedStreak, "Last played", stats.playedStreak.lastPlayed),
		);
	} else {
		const streak = filter === "daily" ? stats.dailyStreak : stats.infiniteStreak;
		overview.push(
			...streakCards(`${filter === "daily" ? "daily" : "infinite"} streak`, streak, "Last won", streak.lastWon),
		);
	}

	content.append(statSection("Overview", overview));

	content.append(
		statSection("Guesses", [
			["Average guesses", formatDecimal(average(guessCounts))],
			["Average guesses on wins", formatDecimal(average(wins.map((game) => (game.guessData ?? []).length)))],
			["Total guesses", String(totalGuesses)],
			[
				"Unique words guessed",
				String(
					new Set(
						games.flatMap((game) =>
							(game.guessData ?? [])
								.map((entry) => (typeof entry === "string" ? entry : entry.word))
								.filter(Boolean),
						),
					).size,
				),
			],
		]),
	);

	const distribution = Array.from({ length: 6 }, (_, index) => ({
		label: `${index + 1} guesses`,
		value: wins.filter((game) => (game.guessData ?? []).length === index + 1).length,
	}));
	distribution.push({ label: "Unsolved", value: losses });
	content.append(barSection("Guess distribution", distribution, String));

	const winTimes = wins.map((game) => game.elapsedMs).filter((time) => Number.isFinite(time) && time > 0);
	const lossTimes = games
		.filter((game) => game.status === "lost")
		.map((game) => game.elapsedMs)
		.filter((time) => Number.isFinite(time) && time > 0);

	content.append(
		statSection("Individual guess times", [
			["Timed guesses", String(guessTimes.length)],
			["Average guess", formatSeconds(average(guessTimes))],
			["Fastest guess", formatSeconds(guessTimes.length ? Math.min(...guessTimes) : null)],
			["Slowest guess", formatSeconds(guessTimes.length ? Math.max(...guessTimes) : null)],
		]),
	);

	const timesByAttempt = Array.from({ length: 6 }, () => []);
	for (const game of games) getGuessTimes(game).forEach((time, index) => timesByAttempt[index]?.push(time));

	content.append(
		statSection(
			"Average time by guess",
			timesByAttempt.map((values, index) => [
				`Guess ${index + 1}`,
				formatSeconds(average(values)),
				`${values.length} timed games`,
			]),
		),
	);

	content.append(
		statSection("Solve times", [
			["Total play time", formatDuration(totalTime)],
			["Average solve", formatDuration(average(solveTimes))],
			["Fastest solve", formatDuration(solveTimes.length ? Math.min(...solveTimes) : null)],
			["Slowest solve", formatDuration(solveTimes.length ? Math.max(...solveTimes) : null)],
			["Average winning time", formatDuration(average(winTimes))],
			["Average losing time", formatDuration(average(lossTimes))],
		]),
	);

	const letterCounts = new Map(Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ", (letter) => [letter, 0]));

	for (const game of games) {
		for (const entry of game.guessData ?? []) {
			const word = (typeof entry === "string" ? entry : (entry.word ?? "")).toUpperCase();
			for (const letter of word) {
				if (letterCounts.has(letter)) letterCounts.set(letter, letterCounts.get(letter) + 1);
			}
		}
	}

	const letters = [...letterCounts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
	const usedLetters = letters.filter((entry) => entry[1] > 0);
	const medianLetter =
		usedLetters.length === 0 ?
			null
		:	[...usedLetters].sort((a, b) => a[1] - b[1])[Math.floor(usedLetters.length / 2)];

	content.append(
		statSection("Letters", [
			["Unique letters used", String(usedLetters.length)],
			["Most-used letter", usedLetters[0]?.[0] ?? "-", usedLetters[0] ? `${usedLetters[0][1]} uses` : ""],
			[
				"Least-used letter",
				usedLetters.at(-1)?.[0] ?? "-",
				usedLetters.at(-1) ? `${usedLetters.at(-1)[1]} uses` : "",
			],
			["Average-used letter", medianLetter?.[0] ?? "-", medianLetter ? `${medianLetter[1]} uses` : ""],
		]),
	);

	content.append(
		barSection(
			"Letter frequency",
			usedLetters.slice(0, 10).map(([letter, value]) => ({ label: letter, value })),
		),
	);

	const hardcoreGames = games.filter((game) => game.hardcore === true);
	const hardcoreWins = hardcoreGames.filter((game) => game.status === "won");

	content.append(
		statSection("Hardcore", [
			["Hardcore games played", String(hardcoreGames.length)],
			["Hardcore wins", String(hardcoreWins.length)],
			["Hardcore win rate", formatRate(hardcoreWins.length, hardcoreGames.length)],
			["Average guesses", formatDecimal(average(hardcoreGames.map((game) => (game.guessData ?? []).length)))],
		]),
	);

	if (filter !== "all") return;

	content.append(
		statSection("Daily", [
			["Daily games played", String(stats.daily.length)],
			["Daily wins", String(stats.daily.filter((game) => game.status === "won").length)],
			[
				"Daily win rate",
				formatRate(stats.daily.filter((game) => game.status === "won").length, stats.daily.length),
			],
			["Average guesses", formatDecimal(average(stats.daily.map((game) => (game.guessData ?? []).length)))],
		]),
	);

	const infinite = stats.infinite;
	const infiniteWins = infinite.filter((game) => game.status === "won");

	content.append(
		statSection("Infinite", [
			["Infinite games played", String(infinite.length)],
			["Infinite wins", String(infiniteWins.length)],
			["Infinite win rate", formatRate(infiniteWins.length, infinite.length)],
			["Average guesses", formatDecimal(average(infinite.map((game) => (game.guessData ?? []).length)))],
		]),
	);
}

function renderStatistics(filter) {
	if (filter === activeFilter) return;

	activeFilter = filter;
	filters.forEach((button) => button.classList.toggle("active", button.dataset.statFilter === filter));
	renderContent(filter);
}

function getGuessTimes(game) {
	const values = (game.guessData ?? []).map((entry) => entry?.elapsedMs);

	if (
		!values.length ||
		!values.every((time, i) => Number.isFinite(time) && time > 0 && (i === 0 || time >= values[i - 1]))
	)
		return [];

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

	for (const [index, item] of items.entries()) {
		const row = element("div", "statistics-bar-row");
		row.append(element("span", "statistics-bar-label", item.label));
		const track = element("div", "statistics-bar-track");
		const fill = element("div", "statistics-bar-fill");
		const key = item.label.length === 1 ? index : item.label;

		fill.style.setProperty("--starting-width", oldWidth[key] ?? "0%");
		oldWidth[key] = `${(item.value / max) * 100}%`;
		fill.style.setProperty("--width", oldWidth[key]);

		track.append(fill);
		row.append(track, element("span", "statistics-bar-value", formatter(item.value)));
		list.append(row);
	}

	section.append(list);
	return section;
}

function formatDate(date) {
	if (!date) return "-";
	return new Intl.DateTimeFormat("en-US", {
		month: "short",
		day: "numeric",
		year: "numeric",
		timeZone: "UTC",
	}).format(new Date(`${date}T00:00:00Z`));
}

function formatDuration(ms) {
	if (!Number.isFinite(ms) || ms < 0) return "-";

	const seconds = Math.round(ms / 1000);
	const hours = Math.floor(seconds / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	const remaining = seconds % 60;

	if (hours) return `${hours}h ${minutes}m`;
	return `${minutes}:${String(remaining).padStart(2, "0")}`;
}

function formatSeconds(ms) {
	return Number.isFinite(ms) && ms >= 0 ? `${(ms / 1000).toFixed(2)}s` : "-";
}

function showStatistics() {
	const requested = new URLSearchParams(location.hash.split("?")[1] ?? "").get("page");
	activeFilter = filterOrder.includes(requested) ? requested : "all";
	filters.forEach((button) => button.classList.toggle("active", button.dataset.statFilter === activeFilter));
	renderContent(activeFilter);
}

filters.forEach((button) =>
	button.addEventListener("click", (event) => {
		event.preventDefault();
		renderStatistics(button.dataset.statFilter);

		const [page] = location.hash.slice(2).split("?");
		const params = new URLSearchParams(location.hash.split("?")[1] ?? "");
		params.set("page", button.dataset.statFilter);
		history.replaceState(null, "", `${location.pathname}${location.search}#/${page}?${params}`);
	}),
);

export { showStatistics };
