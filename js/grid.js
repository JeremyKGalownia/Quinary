const gridEl = document.getElementById("grid");
let errorTimeout = null;

function initGrid(canSwitch = true, onSwitch = () => {}) {
	gridEl.addEventListener("pointerdown", (event) => {
		const cell = event.target.closest(".cell");
		if (!cell) return;
		const activeCell = getActiveCell();
		if (!activeCell || cell.dataset.row !== activeCell.dataset.row) return;
		if (canSwitch) onSwitch(Number(cell.dataset.col), true);
	});
}

function getCell(row, col) {
	return gridEl.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
}

function getActiveCell() {
	return gridEl.querySelector(".cell.active");
}

function setCellState(row, col, state, isState = true) {
	getCell(row, col)?.classList.toggle(state, isState);
}

function setCellActive(row, col, active = true) {
	gridEl.querySelectorAll(".cell.active").forEach((el) => el.classList.remove("active"));
	setCellState(row, col, "active", active);
}

function getCellCharacter(row, col) {
	return getCell(row, col)?.innerText;
}

async function flipRow(rowIndex, { won = false, onTileFlip = () => {}, signal, fast = false } = {}) {
	const row = gridEl.children[rowIndex];
	if (!row) return;
	const pending = new Set(won ? ["flip", "bounce"] : ["flip"]);
	const cells = Array.from(row.children);
	const activeCell = row.querySelector(".cell.active");
	const lastCell = cells[4];
	const timeouts = new Set();

	return new Promise((resolve) => {
		function abort() {
			gridEl.classList.add("no-animate");
			row.classList.remove("flip", "win");
			activeCell?.classList.remove("active-fading");
			cells.forEach((cell) => {
				cell.removeEventListener("animationstart", animStart);
				cell.removeEventListener("animationend", animEnd);
			});
			timeouts.forEach(clearTimeout);
			timeouts.clear();
			void gridEl.offsetWidth;
			gridEl.classList.remove("no-animate");
			signal?.removeEventListener("abort", abort);
			resolve();
		}
		function animStart(event) {
			if (event.animationName !== "flip") return;
			const cell = event.currentTarget;
			cell.removeEventListener("animationstart", animStart);
			const index = cells.indexOf(cell);
			const duration = cell
				.getAnimations()
				.find((animation) => animation.animationName === "flip")
				?.effect?.getComputedTiming()?.duration;
			if (duration) {
				const timeout = setTimeout(() => {
					timeouts.delete(timeout);
					onTileFlip(index);
				}, duration / 2);
				timeouts.add(timeout);
			} else onTileFlip(index);
		}
		function animEnd(event) {
			if (!pending.delete(event.animationName)) return;
			if (pending.size) return;
			lastCell.removeEventListener("animationend", animEnd);
			lastCell.classList.remove("active-fading");
			signal?.removeEventListener("abort", abort);
			timeouts.forEach(clearTimeout);
			timeouts.clear();
			resolve();
		}
		cells.forEach((cell) => cell.addEventListener("animationstart", animStart));
		lastCell.addEventListener("animationend", animEnd);

		if (signal?.aborted) {
			abort();
			return;
		}
		signal?.addEventListener("abort", abort, { once: true });

		if (won) row.classList.add("win");
		activeCell?.classList.add("active-fading");
		activeCell?.classList.remove("active");

		row.style.setProperty("--flip-dur", fast ? "125ms" : "250ms");
		row.classList.add("flip");
	});
}

async function fadeCells() {
	const cells = Array.from(gridEl.querySelectorAll(".cell"));
	const colored = cells.some((cell) => cell.matches(".correct, .present, .absent"));
	const hasText = cells.some((cell) => cell.querySelector("span")?.textContent);
	const hasActive = cells.some((cell) => cell.classList.contains("active"));
	if (!colored && !hasText && !hasActive) return;
	gridEl.classList.add("resetting");
	gridEl.querySelectorAll(".row").forEach((row) => row.classList.remove("flip", "win", "shake"));
	void gridEl.offsetWidth;

	const animations = gridEl
		.getAnimations({ subtree: true })
		.filter((animation) => ["fade-cells", "fade-cell-text"].includes(animation.animationName));

	try {
		await Promise.all(animations.map((animation) => animation.finished.catch(() => {})));
	} finally {
		gridEl.classList.remove("resetting");
		cells.forEach((cell) => {
			cell.classList.remove("active", "active-fading", "correct", "present", "absent");
			cell.replaceChildren();
		});
		void gridEl.offsetWidth;
	}
}

function setCellCharacter(row, col, char, animate = true) {
	const parent = getCell(row, col);
	if (!parent) return;
	const span = document.createElement("span");
	span.innerText = String(char);
	if (!animate) span.style.animation = "none";
	parent.replaceChildren(span);
}

function shakeRow(row = 0) {
	const rowEl = gridEl.children[row];
	if (!rowEl) return;

	function cleanup(event) {
		if (event.target !== rowEl || event.animationName !== "shake") return;
		rowEl.classList.remove("shake");
		rowEl.removeEventListener("animationend", cleanup);
		rowEl.removeEventListener("animationcancel", cleanup);
	}

	rowEl.addEventListener("animationend", cleanup);
	rowEl.addEventListener("animationcancel", cleanup);
	rowEl.classList.add("shake");
}

function resetGrid() {
	gridEl.classList.add("no-animate");
	gridEl.querySelectorAll(".row").forEach((row) => {
		row.classList.remove("flip", "win", "shake");

		row.querySelectorAll(".cell").forEach((cell) => {
			cell.replaceChildren();
			cell.className = "cell";
		});
	});
	void gridEl.offsetWidth;
	gridEl.classList.remove("no-animate");
}

function showGuessError(message) {
	clearTimeout(errorTimeout);
	delete gridEl.dataset.error;
	void gridEl.offsetWidth;
	gridEl.dataset.error = message;
	errorTimeout = setTimeout(() => {
		delete gridEl.dataset.error;
		errorTimeout = null;
	}, 1500);
}

export {
	initGrid,
	setCellActive,
	setCellState,
	getCellCharacter,
	setCellCharacter,
	shakeRow,
	flipRow,
	resetGrid,
	getCell,
	fadeCells,
	showGuessError
};
