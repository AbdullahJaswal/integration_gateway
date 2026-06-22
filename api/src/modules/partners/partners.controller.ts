import { Body, Controller, Get, Post, UseGuards } from "@nestjs/common";
import {
	ApiCreatedResponse,
	ApiOkResponse,
	ApiOperation,
	ApiSecurity,
	ApiTags,
} from "@nestjs/swagger";
import { CurrentPartner } from "../../common/decorators/current-partner.decorator";
import { ApiKeyGuard } from "../../common/guards/api-key.guard";
import {
	PartnerProfileDto,
	RegisterPartnerResponseDto,
} from "./dto/partner-responses.dto";
import { RegisterPartnerDto } from "./dto/register-partner.dto";
import type { Partner } from "./entities/partner.entity";
import { PartnersService } from "./partners.service";

@ApiTags("partners")
@Controller("partners")
export class PartnersController {
	constructor(private readonly partnersService: PartnersService) {}

	@Post()
	@ApiOperation({
		operationId: "register",
		summary: "Register a partner and receive an API key",
	})
	@ApiCreatedResponse({ type: RegisterPartnerResponseDto })
	async register(@Body() dto: RegisterPartnerDto) {
		const { partner, apiKey, webhookSecret } =
			await this.partnersService.register(dto.name);
		return { id: partner.id, name: partner.name, apiKey, webhookSecret };
	}

	@Get("me")
	@UseGuards(ApiKeyGuard)
	@ApiSecurity("api-key")
	@ApiOperation({
		operationId: "getMe",
		summary: "Get the authenticated partner profile",
	})
	@ApiOkResponse({ type: PartnerProfileDto })
	me(@CurrentPartner() partner: Partner) {
		return {
			id: partner.id,
			name: partner.name,
			isActive: partner.isActive,
			webhookSecret: partner.webhookSecret,
			createdAt: partner.createdAt,
		};
	}
}
