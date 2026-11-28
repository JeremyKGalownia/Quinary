const keyboard = document.getElementById("keyboard");
const states = ["correct", "present", "absent"];
const priority = { absent: 1, present: 2, correct: 3 };
let initialized = false;

function initKeyboard(onKey) {
	if (!keyboard) throw new Error("Could not find #keyboard.");
	if (typeof onKey !== "function") throw new TypeError("initKeyboard requires an onKey callback.");
	if (initialized) return;
	initialized = true;

	keyboard.addEventListener("pointerdown", (event) => {
		const key = event.target.closest(".key");
		if (key) {
			onKey(key.dataset.key);
		}
	});

	document.addEventListener("keydown", (event) => {
		if (event.ctrlKey || event.metaKey || event.altKey) return;
		const key = event.key;
		if (!/^[a-z]$/i.test(key) && key !== "Backspace" && key !== "Enter") return;

		setKeyActive(key, true);
		onKey(key);
	});

	document.addEventListener("keyup", (event) => setKeyActive(event.key, false));
}

function setKeyActive(key, active) {
	keyboard.querySelector(`[data-key="${key.toUpperCase()}"]`)?.classList.toggle("active", active);
}

function resetKeyboard() {
	keyboard.classList.add("restoring");
	keyboard.querySelectorAll(".key").forEach((key) => {
		key.classList.remove(...states, "active", "no-animation");
	});
}

function finishKeyboardRestore() {
	return new Promise((resolve) => {
		requestAnimationFrame(() =>
			requestAnimationFrame(() => {
				keyboard.classList.remove("restoring"); // pain in th ass, double req anim for full repaint frame
				resolve();
			}),
		);
	});
}

function setKeyboardDisabled(val) {
	keyboard.classList.toggle("disabled", val);
}

function updateKeyboardKey(letter, state, animate = true) {
	const key = keyboard.querySelector(`[data-key="${letter.toUpperCase()}"]`);
	if (!key || !priority[state]) return;
	key.classList.toggle("no-animation", !animate);

	const currentState = states.find((current) => key.classList.contains(current));
	if (!currentState || priority[state] > priority[currentState]) {
		key.classList.remove(...states);
		key.classList.add(state);
	}
}

export { initKeyboard, resetKeyboard, finishKeyboardRestore, updateKeyboardKey, setKeyboardDisabled };
