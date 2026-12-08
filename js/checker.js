// This, most regretably, was from ChatGPT. I do not want to learn another API only to use it once
// I did make the simple ah xor tho

const xor = (text) =>
	text
		.split("")
		.map((char) => String.fromCharCode(char.charCodeAt(0) ^ 13))
		.join("");

async function checksum(data) {
	const bytes = new TextEncoder().encode(JSON.stringify(data));
	const hash = await crypto.subtle.digest("SHA-256", bytes);
	return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function verifyChecksum(data, expected) {
	return (await checksum(data)) === expected;
}

export { checksum, verifyChecksum, xor };
