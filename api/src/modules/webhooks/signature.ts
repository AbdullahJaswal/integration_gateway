import { createHmac } from "node:crypto";

export function signWebhook(
	secret: string,
	timestamp: number,
	body: string,
): string {
	return createHmac("sha256", secret)
		.update(`${timestamp}.${body}`)
		.digest("hex");
}
