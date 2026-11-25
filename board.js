const grid = document.getElementById("grid");
const states = ["correct", "present", "absent"];

function constructGrid() {
	if (!grid) throw new Error("Could not find #grid.");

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
	if (col >= 5 || row >= 6) return;
	grid.querySelector(".cell.active")?.classList.remove("active");
	setCellState(col, row, "active");
}

function shakeRow(rowIndex) {
	const row = grid.children[rowIndex];
	if (!row) return;

	row.classList.remove("shake");
	void row.offsetWidth;
	row.classList.add("shake");
	row.addEventListener("animationend", (event) => {
		if (event.target === row && event.animationName === "shake") {
			row.classList.remove("shake");
		}
	}, { once: true });
}

function revealRow(rowIndex, { won = false, onTileFlip = () => {} } = {}) {
	return new Promise((resolve) => {
		const row = grid.children[rowIndex];
		if (!row) {
			resolve();
			return;
		}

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
			resolve();
		}

		lastCell.addEventListener("animationend", onAnimationEnd);
		cells.forEach((cell, i) => {
			const onAnimationStart = (event) => {
				if (event.animationName !== "flip") return;
				cell.removeEventListener("animationstart", onAnimationStart);
				setTimeout(() => onTileFlip(i), 250);
			};
			cell.addEventListener("animationstart", onAnimationStart);
		});

		if (won) row.classList.add("win");
		activeCell?.classList.add("active-fading");
		activeCell?.classList.remove("active");
		row.classList.add("flip");
	});
}

async function fadeCells() {
	const cells = [...grid.querySelectorAll(".cell")];
	const coloredCells = cells.filter((cell) => cell.matches(".correct, .present, .absent"));

	if (!coloredCells.length) return;

	grid.classList.add("resetting");
	await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

	const cell = coloredCells[0];
	const transition = new Promise((resolve) => {
		function onEnd(event) {
			if (event.target !== cell || event.propertyName !== "background-color") return;
			cell.removeEventListener("transitionend", onEnd);
			resolve();
		}
		cell.addEventListener("transitionend", onEnd);
	});

	cells.forEach((currentCell) => {
		currentCell.classList.remove(...states, "active", "active-fading");
	});

	await transition;
	grid.classList.remove("resetting");
}

export { constructGrid, resetGrid, getCell, setCellState, setCellActive, shakeRow, revealRow, fadeCells };
