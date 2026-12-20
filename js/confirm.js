import { closeDialog } from "./dialog.js";

const panel = document.getElementById("confirm-panel");
const heading = document.getElementById("confirm-title");
const body = document.getElementById("confirm-message");
const cancelButton = document.getElementById("confirm-cancel");
const acceptButton = document.getElementById("confirm-accept");

let resolveChoice = null;

function settle(accepted) {
	if (!resolveChoice) return;
	const resolve = resolveChoice;
	resolveChoice = null;
	resolve(accepted);
	closeDialog(panel);
}

function confirmAction({ title, message, confirmLabel = "Confirm", cancelLabel = "Cancel" }) {
	if (resolveChoice) return Promise.resolve(false);

	heading.textContent = title;
	body.textContent = message;
	acceptButton.textContent = confirmLabel;
	cancelButton.textContent = cancelLabel;

	return new Promise((resolve) => {
		resolveChoice = resolve;
		if (!panel.open) panel.showModal();
	});
}

cancelButton.addEventListener("click", () => settle(false));
acceptButton.addEventListener("click", () => settle(true));

panel.addEventListener("click", (event) => {
	const rect = panel.getBoundingClientRect();
	const isInDialog =
		event.clientX >= rect.left &&
		event.clientX <= rect.right &&
		event.clientY >= rect.top &&
		event.clientY <= rect.bottom;

	if (!isInDialog) settle(false);
});

panel.addEventListener("cancel", (event) => {
	event.preventDefault();
	settle(false);
});

panel.addEventListener("close", () => {
	panel.classList.remove("closing");
	if (!resolveChoice) return;
	const resolve = resolveChoice;
	resolveChoice = null;
	resolve(false);
});

window.addEventListener("hashchange", () => settle(false));

export { confirmAction };
