const keyboard = document.getElementById("keyboard");

function constructKeyboard() {
	const rows = [[..."QWERTYUIOP"], [..."ASDFGHJKL"], ["ENTER", ..."ZXCVBNM", "BACKSPACE"]];

	keyboard.innerHTML = rows
		.map(
			(row) =>
				`<div class="row">${row
					.map(
						(key) =>
							`<button class="key" data-key="${key}">${
								key === "BACKSPACE" ? "⌫"
								: key === "ENTER" ? "⏎"
								: key
							}</button>`,
					)
					.join("")}</div>`,
		)
		.join("");
}

export function initKeyboard() {
	constructKeyboard();
	keyboard.addEventListener("click", (event) => {
		const key = event.target.closest(".key");
		if (key) enqueueKey(key.dataset.key);
    });
    
	document.addEventListener("keydown", (event) => {
		if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
		const key = event.key;
		if (!/^[a-z]$/i.test(key) && key !== "Backspace" && key !== "Enter") {
			return;
		}
		setKeyActive(key, true);
		enqueueKey(key);
	});
}
export function setKeyActive(key, active) {
	keyboard.querySelector(`[data-key="${key.toUpperCase()}"]`)?.classList.toggle("active", active);
}
