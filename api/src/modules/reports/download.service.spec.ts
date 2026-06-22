import "reflect-metadata";
import { describe, expect, it } from "bun:test";
import { DownloadService } from "./download.service";

function makeService(): DownloadService {
	const config = {
		getOrThrow: (key: string) =>
			key === "DOWNLOAD_SIGNING_SECRET"
				? "test-secret"
				: "http://localhost:3000",
	};
	return new DownloadService(config as never);
}

describe("DownloadService", () => {
	it("verifies a link it just signed", () => {
		const service = makeService();
		const { url } = service.createLink("report-123");
		const params = new URL(url).searchParams;
		const expires = Number(params.get("expires"));
		const signature = params.get("signature") ?? "";
		expect(service.verify("report-123", expires, signature)).toBe(true);
	});

	it("rejects a tampered signature", () => {
		const service = makeService();
		const { url } = service.createLink("report-123");
		const expires = Number(new URL(url).searchParams.get("expires"));
		expect(service.verify("report-123", expires, "not-the-signature")).toBe(
			false,
		);
	});

	it("rejects a signature minted for a different report", () => {
		const service = makeService();
		const { url } = service.createLink("report-123");
		const params = new URL(url).searchParams;
		const expires = Number(params.get("expires"));
		const signature = params.get("signature") ?? "";
		expect(service.verify("report-999", expires, signature)).toBe(false);
	});

	it("rejects an expired link", () => {
		const service = makeService();
		const past = Math.floor(Date.now() / 1000) - 60;
		expect(service.verify("report-123", past, "anything")).toBe(false);
	});
});
