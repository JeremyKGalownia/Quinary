import { setSettings, setHardcoreEnabled } from "./game.js";

const openButton = document.getElementById("options-button");
const closeButton = document.getElementById("close-options");
const optionsPanel = document.getElementById("options-panel");

const showTimer = document.getElementById("show-timer");
const speedrun = document.getElementById("speedrun");
const hardcore = document.getElementById("hardcore-mode");
const movePosition = document.getElementById("move-position");

const rootData = document.documentElement.dataset;
const actions = { onOpen: null, onClose: null };

function setActions(onOpen = () => {}, onClose = () => {}) {
	if (typeof onOpen === "function") actions.onOpen = onOpen;
	if (typeof onClose === "function") actions.onClose = onClose;
}

function openOptions() {
	showTimer.checked = rootData.showTimer === "true";
	speedrun.checked = rootData.speedrun === "true";
	hardcore.checked = rootData.hardcore === "true";
	movePosition.checked = rootData.movePosition === "true";
	if (optionsPanel.open) return;
	actions.onOpen?.();
	optionsPanel.showModal();
}

async function closeOptions() {
	return new Promise((resolve) => {
		if (!optionsPanel.open || optionsPanel.classList.contains("closing")) {
			resolve();
			return;
		}

		const onTransitionEnd = (event) => {
			if (event.target !== optionsPanel || event.propertyName !== "opacity") return;
			optionsPanel.removeEventListener("transitionend", onTransitionEnd);
			optionsPanel.close();
			optionsPanel.classList.remove("closing");
			resolve();
		};

		optionsPanel.addEventListener("transitionend", onTransitionEnd);
		optionsPanel.classList.add("closing");
	});
}

optionsPanel.addEventListener("click", (event) => {
	if (event.target === optionsPanel) closeOptions();
});

closeButton.addEventListener("click", closeOptions);
optionsPanel.addEventListener("cancel", (event) => {
	event.preventDefault();
	closeOptions();
});
optionsPanel.addEventListener("close", () => {
	optionsPanel.classList.remove("closing");
	openButton.blur();
	actions.onClose?.();
});
openButton.addEventListener("click", openOptions);

showTimer.addEventListener("change", () => {
	rootData.showTimer = showTimer.checked;
	setSettings({ showTimer: showTimer.checked });
});

speedrun.addEventListener("change", () => {
	rootData.speedrun = speedrun.checked;
	setSettings({ speedrun: speedrun.checked });
});

hardcore.addEventListener("change", () => {
	rootData.hardcore = hardcore.checked;
	setSettings({ hardcore: hardcore.checked });
	setHardcoreEnabled(hardcore.checked);
});

movePosition.addEventListener("change", () => {
	rootData.movePosition = movePosition.checked;
	setSettings({ movePosition: movePosition.checked });
});

export { setActions, closeOptions };
