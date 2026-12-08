const resultsPanel = document.getElementById("results");
const resultsSubtitle = document.getElementById("results-subtitle");
const resultsWord = document.getElementById("results-word");
const resultsDictionary = document.getElementById("results-dictionary");
const resultsTotal = document.getElementById("result-total");
const resultsAverage = document.getElementById("result-average");
const resultsFastest = document.getElementById("result-fastest");
const resultsSlowest = document.getElementById("result-slowest");
const resultsFirst = document.getElementById("result-first");
const resultsGuesses = document.getElementById("result-guesses");
const resultsLetters = document.getElementById("result-letters");
const resultsCopy = document.getElementById("results-copy");
const resultsNext = document.getElementById("results-next");
const resultsFavoriteLetter = document.getElementById("result-favorite-letter");
const streak = document.getElementById("streak");
const close = document.getElementById("close-results");

function formatTime(ms) {
	return Number.isFinite(ms) ? `${(ms / 1000).toFixed(2)}s` : "-";
}

function buildCopyText(stats) {
	const score = stats.won ? `${stats.guesses}/6` : "X/6";
	const pattern = stats.guessPattern || "";

	if (stats.gameMode === "daily") return `Quintet Daily - ${formatPuzzleDate(stats.date)}\n${score}\n\n${pattern}`;
	return `Quintet Infinite\n${stats.word.toUpperCase()} - ${score}\n\n${pattern}`;
}

function formatPuzzleDate(date) {
	if (!date) return "";
	return new Intl.DateTimeFormat("en-US", {
		month: "long",
		day: "numeric",
		year: "numeric",
		timeZone: "UTC",
	}).format(new Date(`${date}T00:00:00Z`));
}

function displayResults(stats) {
	streak.textContent = stats.streak;
	resultsSubtitle.textContent = `${stats.gameMode} completed`;
	resultsWord.textContent = stats.word.toUpperCase();
	resultsDictionary.href = `https://www.merriam-webster.com/dictionary/${encodeURIComponent(stats.word.toLowerCase())}`;
	resultsTotal.textContent = formatTime(stats.totalMs);
	resultsAverage.textContent = formatTime(stats.averageGuessMs);
	resultsFastest.textContent = formatTime(stats.fastestGuessMs);
	resultsSlowest.textContent = formatTime(stats.slowestGuessMs);
	resultsFirst.textContent = formatTime(stats.firstGuessMs);
	resultsGuesses.textContent = `${stats.guesses} / 6`;
	resultsLetters.textContent = `${stats.lettersUsed.size} / 26`;
	resultsNext.textContent = stats.gameMode === "daily" ? "Play Infinite" : "Play Again";
	resultsFavoriteLetter.textContent = stats.favoriteLetter;
	resultsCopy.textContent = "Copy Result";

	close.onclick = () => closeResults();

	resultsCopy.onclick = async () => {
		try {
			await navigator.clipboard.writeText(buildCopyText(stats));
		} catch {}
	};
	if (!resultsPanel.open) resultsPanel.showModal();
}

async function closeResults() {
	return new Promise((resolve) => {
		if (!resultsPanel.open || resultsPanel.classList.contains("closing")) {
			resolve();
			return;
		}

		const onTransitionEnd = (event) => {
			if (event.target !== resultsPanel || event.propertyName !== "opacity" || event.psuedoElement === "") return;

			resultsPanel.removeEventListener("transitionend", onTransitionEnd);
			resultsPanel.close();
			resultsPanel.classList.remove("closing");
			resolve();
		};

		resultsPanel.addEventListener("transitionend", onTransitionEnd);
		resultsPanel.classList.add("closing");
	});
}

export { displayResults, closeResults };
