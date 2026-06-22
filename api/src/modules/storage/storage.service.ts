import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class StorageService {
	private readonly baseDir: string;

	constructor(configService: ConfigService) {
		this.baseDir = configService.getOrThrow<string>("STORAGE_DIR");
	}

	async saveBytes(key: string, data: Uint8Array): Promise<void> {
		const destination = this.resolve(key);
		await mkdir(dirname(destination), { recursive: true });
		await writeFile(destination, data);
	}

	async remove(key: string): Promise<void> {
		await rm(this.resolve(key), { force: true });
	}

	resolve(key: string): string {
		return join(this.baseDir, key);
	}
}
