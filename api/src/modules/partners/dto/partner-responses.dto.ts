import { ApiProperty } from "@nestjs/swagger";

export class RegisterPartnerResponseDto {
	@ApiProperty()
	id: string;

	@ApiProperty()
	name: string;

	@ApiProperty({
		description: "Shown once at registration. Store it securely.",
	})
	apiKey: string;

	@ApiProperty({
		description: "Used to verify the X-Webhook-Signature header.",
	})
	webhookSecret: string;
}

export class PartnerProfileDto {
	@ApiProperty()
	id: string;

	@ApiProperty()
	name: string;

	@ApiProperty()
	isActive: boolean;

	@ApiProperty()
	webhookSecret: string;

	@ApiProperty({ format: "date-time" })
	createdAt: Date;
}
