const fallbackMs = 600;

function closeDialog(dialog) {
	return new Promise((resolve) => {
		if (!dialog.open || dialog.classList.contains("closing")) {
			resolve();
			return;
		}

		const pending = new Set(["", "::backdrop"]);
		let fallback = null;

		function finish() {
			clearTimeout(fallback);
			dialog.removeEventListener("transitionend", onTransitionEnd);
			dialog.close();
			dialog.classList.remove("closing");
			resolve();
		}

		function onTransitionEnd(event) {
			if (event.target !== dialog || event.propertyName !== "opacity") return;
			pending.delete(event.pseudoElement ?? "");
			if (!pending.size) finish();
		}

		dialog.addEventListener("transitionend", onTransitionEnd);
		fallback = setTimeout(finish, fallbackMs);
		dialog.classList.add("closing");
	});
}



export { closeDialog };
