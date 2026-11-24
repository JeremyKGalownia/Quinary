let startTime = null;
let hasStarted = false;
let intervalId = null;

function formatTime(time, ms = false) {
	const minutes = Math.floor(time / 60000);
	const seconds = Math.floor((time % 60000) / 1000);

	return `${minutes}:${String(seconds).padStart(2, "0")}${
		ms ? `.${String(Math.floor((time % 1000) / 10)).padStart(2, "0")}` : ""
	}`;
}

export function stopTimer() {
	if (intervalId === null) {
		return;
	}

	clearInterval(intervalId);
	intervalId = null;
}

export function startTimer() {
	if (intervalId !== null) {
		return;
	}
	if (!startTime) {
		startTime = performance.now();
	}
	intervalId = setInterval(() => {
		time.textContent = formatTime(Math.floor(performance.now() - startTime));
	}, 250);
}

export function resetTimer() {
	stopTimer();
	hasStarted = false;
	time.textContent = "--:--";
}

export function getElapsed() {
	return formatTime(performance.now() - startTime, true);
}
