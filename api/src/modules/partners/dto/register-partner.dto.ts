import { IsNotEmpty, IsString, MaxLength } from "class-validator";

export class RegisterPartnerDto {
	@IsString()
	@IsNotEmpty()
	@MaxLength(255)
	name: string;
}
