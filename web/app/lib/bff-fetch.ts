// Route these through our own server rather than directly to the gateway, so the API key is never exposed to the browser.
const BFF_BASE = "/api/gw";

export const bffFetch = async <T>(
	url: string,
	options?: RequestInit,
): Promise<T> => {
	const response = await fetch(`${BFF_BASE}${url}`, {
		...options,
		credentials: "same-origin",
	});

	if (!response.ok) {
		let message = `Request failed (${response.status})`;
		try {
			const data = (await response.json()) as { message?: unknown };
			if (Array.isArray(data.message)) {
				message = data.message.join(", ");
			} else if (typeof data.message === "string") {
				message = data.message;
			}
		} catch {
			// response body was not JSON
		}
		throw new Error(message);
	}

	if (response.status === 204) {
		return undefined as T;
	}

	const text = await response.text();
	return (text ? JSON.parse(text) : undefined) as T;
};
