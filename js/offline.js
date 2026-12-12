const supported = "serviceWorker" in navigator;

async function clearCaches() {
	if (!("caches" in window)) return;
	const names = await caches.keys();
	await Promise.all(names.map((name) => caches.delete(name)));
}

async function enableWorker() {
	if (!supported) return false;
	try {
		await navigator.serviceWorker.register("./sw.js");
		await navigator.serviceWorker.ready;
		return true;
	} catch (error) {
		console.error("Service worker registration failed:", error);
		return false;
	}
}

async function disableWorker() {
	if (supported) {
		try {
			const registrations = await navigator.serviceWorker.getRegistrations();
			await Promise.all(registrations.map((registration) => registration.unregister()));
		} catch (error) {
			console.error("Service worker unregister failed:", error);
		}
	}
	await clearCaches();
}

async function applyWorkerSetting(enabled) {
	if (!supported) return false;

	const registrations = await navigator.serviceWorker.getRegistrations().catch(() => []);

	if (enabled) {
		if (registrations.length && navigator.serviceWorker.controller) return false;
		return enableWorker();
	}

	if (!registrations.length) return false;
	await disableWorker();
	return true;
}

export { clearCaches, enableWorker, disableWorker, applyWorkerSetting };
