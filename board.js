const grid = document.getElementById("grid");
const states = ["correct", "present", "absent"];

function resetGrid() {
	grid.querySelectorAll(".row").forEach((row) => {
		row.classList.remove("flip", "win", "shake");

		row.querySelectorAll(".cell").forEach((cell) => {
			cell.replaceChildren();
			cell.className = "cell";
		});
	});
}

function getCell(col, row) {
	return grid.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
}

function setCellState(col, row, state) {
	getCell(col, row)?.classList.add(state);
}

function setCellActive(col, row) {
	if (col >= 5 || row >= 6) {
		return;
	}
	grid.querySelector(".cell.active")?.classList.remove("active");
	setCellState(col, row, "active");
}

function shakeRow(rowIndex) {
	const row = grid.children[rowIndex];
	if (!row) {
		return;
	}

	row.classList.remove("shake");
	void row.offsetWidth;
	row.classList.add("shake");
	row.addEventListener(
		"animationend",
		(event) => {
			if (event.target === row && event.animationName === "shake") {
				row.classList.remove("shake");
			}
		},
		{ once: true },
	);
}
function revealRow(rowIndex, { won = false, onTileFlip = () => {} } = {}) {
	const row = grid.children[rowIndex];
	if (!row) return Promise.resolve();

	return new Promise((resolve) => {
		const cells = [...row.children];
		const lastCell = cells[4];
		const activeCell = row.querySelector(".cell.active");
		const pending = new Set(won ? ["flip", "bounce"] : ["flip"]);

		function onAnimationEnd(event) {
			if (event.target !== lastCell || !pending.delete(event.animationName)) {
				return;
			}

			if (!pending.size) {
				lastCell.removeEventListener("animationend", onAnimationEnd);
				activeCell?.classList.remove("active-fading");
				row.classList.remove("flip");
				resolve();
			}
		}

		function onAnimationStart(event) {
			if (event.animationName !== "flip") {
				return;
			}

			const cell = event.currentTarget;
			cell.removeEventListener("animationstart", onAnimationStart);

			const index = cells.indexOf(cell);
			const duration = cell
				.getAnimations()
				.find((animation) => animation.animationName === "flip")
				?.effect?.getComputedTiming().duration;

			if (duration === 0) {
				onTileFlip(index);
			} else {
				setTimeout(() => onTileFlip(index), duration / 2);
			}
		}

		lastCell.addEventListener("animationend", onAnimationEnd);
		cells.forEach((cell) => cell.addEventListener("animationstart", onAnimationStart));

		if (won) row.classList.add("win");
		activeCell?.classList.add("active-fading");
		activeCell?.classList.remove("active");
		row.classList.add("flip");
	});
}

async function fadeCells() {
	const cells = [...grid.querySelectorAll(".cell")];
	const coloredCells = cells.filter((cell) => cell.matches(".correct, .present, .absent"));

	if (!coloredCells.length) {
		return;
	}

	grid.classList.add("resetting");
	void grid.offsetWidth;
	cells.forEach((cell) => {
		cell.classList.remove(...states, "active", "active-fading");
	});

	try {
		const transitions = grid
			.getAnimations({ subtree: true })
			.filter((animation) => "transitionProperty" in animation);

		await Promise.all(transitions.map((animation) => animation.finished.catch(() => {})));
	} finally {
		grid.classList.remove("resetting");
	}
}

export { resetGrid, getCell, setCellState, setCellActive, shakeRow, revealRow, fadeCells };
