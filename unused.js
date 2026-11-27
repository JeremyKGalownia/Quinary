// function constructGrid() {
// 	if (!grid) throw new Error("Could not find #grid.");

// 	const fragment = document.createDocumentFragment();
// 	for (let r = 0; r < 6; r++) {
// 		const row = document.createElement("div");
// 		row.className = "row";
// 		for (let c = 0; c < 5; c++) {
// 			const cell = document.createElement("div");
// 			cell.className = "cell";
// 			cell.dataset.col = c;
// 			cell.dataset.row = r;
// 			row.appendChild(cell);
// 		}
// 		fragment.appendChild(row);
// 	}
// 	grid.replaceChildren(fragment);
// }



// function constructKeyboard() {
// 	const rows = [[..."QWERTYUIOP"], [..."ASDFGHJKL"], ["ENTER", ..."ZXCVBNM", "BACKSPACE"]];

// 	keyboard.innerHTML = rows
// 		.map(
// 			(row) =>
// 				`<div class="row">${row
// 					.map(
// 						(key) =>
// 							`<button class="key" data-key="${key}">${
// 								key === "BACKSPACE" ? "⌫"
// 								: key === "ENTER" ? "⏎"
// 								: key
// 							}</button>`,
// 					)
// 					.join("")}</div>`,
// 		)
// 		.join("");
// }