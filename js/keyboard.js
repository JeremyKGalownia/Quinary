const keyboardEl = document.getElementById('keyboard');

function initKeyboard(onKey = () => {}, onSwitch = () => {}) {
	if (typeof onKey !== 'function') throw new Error('onKey must be functions.');

	keyboardEl.addEventListener('pointerdown', (event) => {
		const key = event.target.closest('.key');
		if (key) onKey(key.dataset.key);
	});

	document.addEventListener('keydown', (event) => {
		if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
		if (document.querySelector('dialog[open]') || event.target.closest?.('input, textarea, select')) return;
		const key = event.key;
		switch (key) {
			case 'ArrowDown':
				onSwitch('end');
				break;
			case 'ArrowRight':
				onSwitch(1);
				break;
			case 'ArrowUp':
				onSwitch('start');
				break;
			case 'ArrowLeft':
				onSwitch(-1);
				break;

			default:
				if (!(/^[a-z]$/i.test(key) || key === 'Backspace' || key === 'Enter')) return;
				if (key == 'Enter') event.preventDefault();
				onKey(key);
				setKeyActive(key);
		}
	});

	document.addEventListener('keyup', (event) => {
		const key = event.key;
		if (!(/^[a-z]$/i.test(key) || key === 'Backspace' || key === 'Enter')) return;
		setKeyActive(key, false);
	});
}

function setKeyActive(key, active = true) {
	setKeyState(key, 'active', active);
}

function setKeyState(key, state, isState = true) {
	const keyEl = keyboardEl.querySelector(`.key[data-key="${key.toUpperCase()}"]`);
	if (!keyEl) return;

	const states = ['absent', 'present', 'correct'];
	if (!states.includes(state)) {
		keyEl.classList.toggle(state, isState);
		return;
	}

	if (!isState) {
		keyEl.classList.remove(state);
		return;
	}

	const currentRank = Math.max(-1, ...states.map((value, index) => (keyEl.classList.contains(value) ? index : -1)));
	const nextRank = states.indexOf(state);
	const bestState = states[Math.max(currentRank, nextRank)];
	keyEl.classList.remove(...states);
	keyEl.classList.add(bestState);
}

function resetKeyboard() {
	keyboardEl.querySelectorAll('.key').forEach((key) => (key.className = 'key'));
}

export { initKeyboard, setKeyState, resetKeyboard };
