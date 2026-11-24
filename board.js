const grid = document.getElementById("grid");

export function constructGrid() {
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

export function resetGrid() {
	grid.querySelectorAll(".row").forEach((row) => {
		row.classList.remove("flip", "win");

		row.querySelectorAll(".cell").forEach((cell) => {
			cell.replaceChildren();
			cell.className = "cell";
		});
	});
}

export function getCell(col, row) {
	return grid.querySelector(`.cell[data-row="${row}"][data-col="${col}"]`);
}

export function setCellState(col, row, state) {
	getCell(col, row)?.classList.add(state);
}

export function setCellActive(col, row) {
	if (col >= 5 || row >= 6) return;
	grid.querySelector(".cell.active")?.classList.remove("active");
	setCellState(col, row, "active");
}
