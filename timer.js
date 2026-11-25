function formatTime(time, ms = false) {
	const minutes = Math.floor(time / 60000);
	const seconds = Math.floor((time % 60000) / 1000);

	return `${minutes}:${String(seconds).padStart(2, "0")}${
		ms ? `.${String(Math.floor((time % 1000) / 10)).padStart(2, "0")}` : ""
	}`;
}

function createTimer(displayElement = null) {
	let startTime = null;
	let endTime = null;
	let intervalId = null;

	function updateDisplay() {
		if (!displayElement || startTime === null) return;
		displayElement.textContent = formatTime(performance.now() - startTime);
	}

	function start() {
		if (intervalId !== null) return;
		if (startTime === null) startTime = performance.now();
		endTime = null;
		updateDisplay();
		intervalId = setInterval(updateDisplay, 250);
	}

	function stop() {
		if (startTime !== null && endTime === null) endTime = performance.now();
		if (intervalId !== null) {
			clearInterval(intervalId);
			intervalId = null;
		}
	}

	function reset() {
		stop();
		startTime = null;
		endTime = null;
		if (displayElement) displayElement.textContent = "--:--";
	}

	function getElapsed() {
		if (startTime === null) return formatTime(0, true);
		return formatTime((endTime ?? performance.now()) - startTime, true);
	}

	return { start, stop, reset, getElapsed };
}

export { createTimer };
