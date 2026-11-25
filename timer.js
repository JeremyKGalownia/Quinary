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

function createTimer(displayElement = null) {
	const speedrun = document.documentElement.dataset.speedrun === "true";

	let startTime = null;
	let endTime = null;
	let intervalId = null;

	function getTime() {
		if (startTime === null) return 0;

		return (endTime ?? performance.now()) - startTime;
	}

	function updateDisplay() {
		if (!displayElement || startTime === null) return;

		displayElement.textContent = formatTime(getTime(), speedrun);
	}

	function start() {
		if (intervalId !== null) return;

		if (startTime === null) {
			startTime = performance.now();
		}

		endTime = null;

		updateDisplay();
		intervalId = setInterval(updateDisplay, speedrun ? 10 : 250);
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

		if (displayElement) {
			displayElement.textContent = speedrun ? "--.--" : "--:--";
		}
	}

	function getElapsed() {
		return formatTime(getTime(), speedrun);
	}

	return {
		start,
		stop,
		reset,
		getElapsed,
	};
}

export { createTimer };
