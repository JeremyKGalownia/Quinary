function formatTime(time, speedrun = false) {
	time = Math.max(0, time);

	if (speedrun) {
		const totalSeconds = Math.floor(time / 1000);
		const hundredths = Math.floor((time % 1000) / 10);

		return `${totalSeconds}.${String(hundredths).padStart(2, "0")}`;
	}

	const totalSeconds = Math.floor(time / 1000);
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;

	return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function createTimer(displayElement = null, speedrun = false, onUpdate = null) {
	let startTime = null;
	let endTime = null;
	let speedrunMode = speedrun;
	let intervalId = null;

	function setTimeMs(ms) {
		startTime = performance.now() - ms;
	}

	function getTime() {
		if (startTime === null) return 0;
		return (endTime ?? performance.now()) - startTime;
	}

	function updateDisplay(save = false) {
		if (displayElement) {
			displayElement.textContent = startTime === null ? "" : formatTime(getTime(), speedrunMode);
		}
		if (save) onUpdate?.();
	}

	function start() {
		if (intervalId !== null) return;

		if (startTime === null) {
			startTime = performance.now();
		}

		endTime = null;

		updateDisplay();
		intervalId = setInterval(() => updateDisplay(true), speedrunMode ? 10 : 250);
	}

	function stop() {
		if (startTime !== null && endTime === null) {
			endTime = performance.now();
		}

		if (intervalId !== null) {
			clearInterval(intervalId);
			intervalId = null;
		}
		updateDisplay();
	}

	function reset() {
		stop();
		startTime = null;
		endTime = null;
		updateDisplay();
	}

	function getTimeMs() {
		return getTime();
	}

	function setSpeedrun(value) {
		if (speedrunMode === value) return;
		const running = intervalId !== null;
		if (running) stop();
		speedrunMode = value;
		updateDisplay();
		if (running) start();
	}

	function getElapsed() {
		return formatTime(getTime(), speedrunMode);
	}

	return {
		setTimeMs,
		start,
		stop,
		reset,
		getElapsed,
		getTimeMs,
		setSpeedrun,
	};
}

export { createTimer };
