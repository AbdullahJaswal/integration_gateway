import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString, IsUrl, MaxLength } from "class-validator";

export class SubmitJobBodyDto {
	@ApiProperty({
		type: "string",
		description:
			'JSON object as a string. Must include "reference" and a valid http(s) "callbackUrl". Any other keys are stored as freeform metadata.',
		example:
			'{"reference":"order-1234","callbackUrl":"https://example.com/hook","priority":"high"}',
	})
	metadata: string;

	@ApiProperty({
		type: "array",
		items: { type: "string", format: "binary" },
		description: "One or more files (png, jpeg, or pdf).",
	})
	files: unknown[];
}

export class SubmitJobMetadataDto {
	@IsString()
	@IsNotEmpty()
	@MaxLength(255)
	reference: string;

	@IsUrl({
		protocols: ["http", "https"],
		require_protocol: true,
		require_tld: false,
	})
	callbackUrl: string;
}
