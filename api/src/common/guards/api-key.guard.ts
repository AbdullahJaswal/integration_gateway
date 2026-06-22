import {
	type CanActivate,
	type ExecutionContext,
	Injectable,
	UnauthorizedException,
} from "@nestjs/common";
import type { Partner } from "../../modules/partners/entities/partner.entity";
import { PartnersService } from "../../modules/partners/partners.service";

@Injectable()
export class ApiKeyGuard implements CanActivate {
	constructor(private readonly partnersService: PartnersService) {}

	async canActivate(context: ExecutionContext): Promise<boolean> {
		const request = context.switchToHttp().getRequest<{
			headers: Record<string, string | undefined>;
			partner?: Partner;
		}>();
		const apiKey = request.headers["x-api-key"];
		if (!apiKey) {
			throw new UnauthorizedException("Missing API key");
		}
		const partner = await this.partnersService.findByApiKey(apiKey);
		if (!partner) {
			throw new UnauthorizedException("Invalid API key");
		}
		request.partner = partner;
		return true;
	}
}
