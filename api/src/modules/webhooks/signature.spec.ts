import { describe, expect, it } from "bun:test";
import { createHmac } from "node:crypto";
import { signWebhook } from "./signature";

describe("signWebhook", () => {
	it("matches an HMAC a partner would recompute from the raw body", () => {
		const secret = "whsec_example";
		const timestamp = 1700000000;
		const body = JSON.stringify({ id: "evt_1", type: "job.completed" });
		const expected = createHmac("sha256", secret)
			.update(`${timestamp}.${body}`)
			.digest("hex");
		expect(signWebhook(secret, timestamp, body)).toBe(expected);
	});

	it("changes when the payload is tampered", () => {
		const secret = "whsec_example";
		const timestamp = 1700000000;
		const original = signWebhook(secret, timestamp, '{"amount":100}');
		const tampered = signWebhook(secret, timestamp, '{"amount":999}');
		expect(original).not.toBe(tampered);
	});

	it("changes when the timestamp changes", () => {
		const secret = "whsec_example";
		const body = '{"id":"evt_1"}';
		expect(signWebhook(secret, 1700000000, body)).not.toBe(
			signWebhook(secret, 1700000001, body),
		);
	});
});
