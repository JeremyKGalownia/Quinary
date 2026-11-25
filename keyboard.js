const keyboard = document.getElementById("keyboard");
const states = ["correct", "present", "absent"];
const priority = { absent: 1, present: 2, correct: 3 };
let initialized = false;

function initKeyboard(onKey) {
	if (!keyboard) throw new Error("Could not find #keyboard.");
	if (typeof onKey !== "function") throw new TypeError("initKeyboard requires an onKey callback.");
	if (initialized) return;
	initialized = true;

	// constructKeyboard();

	keyboard.addEventListener("pointerdown", (event) => {
		const key = event.target.closest(".key");
		if (key) onKey(key.dataset.key);
	});

	document.addEventListener("keydown", (event) => {
		if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
		const key = event.key;
		if (!/^[a-z]$/i.test(key) && key !== "Backspace" && key !== "Enter") return;

		setKeyActive(key, true);
		onKey(key);
	});

	document.addEventListener("keyup", (event) => {
		setKeyActive(event.key, false);
	});
}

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

function setKeyActive(key, active) {
	keyboard.querySelector(`[data-key="${key.toUpperCase()}"]`)?.classList.toggle("active", active);
}

function resetKeyboard() {
	keyboard.querySelectorAll(".key").forEach((key) => {
		key.classList.remove(...states, "active");
	});
}

function updateKeyboardKey(letter, state) {
	const key = keyboard.querySelector(`[data-key="${letter.toUpperCase()}"]`);
	if (!key || !priority[state]) return;

	const currentState = states.find((current) => key.classList.contains(current));
	if (!currentState || priority[state] > priority[currentState]) {
		key.classList.remove(...states);
		key.classList.add(state);
	}
}

export { initKeyboard, resetKeyboard, updateKeyboardKey };
