import { createHmac, timingSafeEqual } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

const DOWNLOAD_TTL_SECONDS = 15 * 60;

@Injectable()
export class DownloadService {
	private readonly secret: string;
	private readonly baseUrl: string;

	constructor(configService: ConfigService) {
		this.secret = configService.getOrThrow<string>("DOWNLOAD_SIGNING_SECRET");
		this.baseUrl = configService.getOrThrow<string>("PUBLIC_BASE_URL");
	}

	createLink(reportId: string): { url: string; expiresAt: string } {
		const expires = Math.floor(Date.now() / 1000) + DOWNLOAD_TTL_SECONDS;
		const signature = this.sign(reportId, expires);
		const url = `${this.baseUrl}/v1/reports/${reportId}/download?expires=${expires}&signature=${signature}`;
		return { url, expiresAt: new Date(expires * 1000).toISOString() };
	}

	verify(reportId: string, expires: number, signature: string): boolean {
		if (!Number.isFinite(expires) || expires < Math.floor(Date.now() / 1000)) {
			return false;
		}
		return safeEqual(this.sign(reportId, expires), signature);
	}

	private sign(reportId: string, expires: number): string {
		return createHmac("sha256", this.secret)
			.update(`${reportId}.${expires}`)
			.digest("hex");
	}
}

function safeEqual(a: string, b: string): boolean {
	const bufferA = Buffer.from(a);
	const bufferB = Buffer.from(b);
	if (bufferA.length !== bufferB.length) {
		return false;
	}
	return timingSafeEqual(bufferA, bufferB);
}
