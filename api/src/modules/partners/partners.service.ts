import { createHash, randomBytes } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import type { Repository } from "typeorm";
import { Partner } from "./entities/partner.entity";

@Injectable()
export class PartnersService {
	constructor(
		@InjectRepository(Partner)
		private readonly partners: Repository<Partner>,
	) {}

	async register(
		name: string,
	): Promise<{ partner: Partner; apiKey: string; webhookSecret: string }> {
		const apiKey = `igw_${randomBytes(32).toString("base64url")}`;
		const webhookSecret = `whsec_${randomBytes(32).toString("base64url")}`;
		const partner = await this.partners.save(
			this.partners.create({
				name,
				apiKeyHash: this.hashApiKey(apiKey),
				webhookSecret,
			}),
		);
		return { partner, apiKey, webhookSecret };
	}

	findByApiKey(apiKey: string): Promise<Partner | null> {
		return this.partners.findOne({
			where: { apiKeyHash: this.hashApiKey(apiKey), isActive: true },
		});
	}

	private hashApiKey(apiKey: string): string {
		return createHash("sha256").update(apiKey).digest("hex");
	}
}
