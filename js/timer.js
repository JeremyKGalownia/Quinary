function createTimer({ displayEl = null, updateMs = 10, onUpdate = () => {} } = {}) {
	let elapsedMs = 0;
	let startedAt = null;
	let intervalId = null;

	function getTimeMs() {
		return elapsedMs + (startedAt === null ? 0 : performance.now() - startedAt);
	}

	function updateDisplay() {
		const time = getTimeMs();
		displayEl?.style.setProperty("--time", time);
		onUpdate?.(time);
	}

	function setTimeMs(ms) {
		elapsedMs = Number.isFinite(ms) ? Math.max(0, ms) : 0;
		if (startedAt !== null) startedAt = performance.now();
		updateDisplay();
	}

	function start() {
		if (intervalId !== null) return;
		startedAt = performance.now();
		intervalId = setInterval(updateDisplay, updateMs);
		updateDisplay();
	}

	function stop() {
		if (startedAt !== null) {
			elapsedMs = getTimeMs();
			startedAt = null;
		}
		if (intervalId !== null) {
			clearInterval(intervalId);
			intervalId = null;
		}
		updateDisplay();
	}

	function isRunning() {
		return intervalId !== null;
	}

	function reset() {
		if (intervalId !== null) clearInterval(intervalId);
		intervalId = null;
		startedAt = null;
		elapsedMs = 0;
		updateDisplay();
	}

	updateDisplay();

	return {
		updateDisplay,
		start,
		stop,
		setTimeMs,
		getTimeMs,
		isRunning,
		reset,
	};
}

export { createTimer };
