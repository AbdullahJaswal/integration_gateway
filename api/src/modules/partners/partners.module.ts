import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ApiKeyGuard } from "../../common/guards/api-key.guard";
import { Partner } from "./entities/partner.entity";
import { PartnersController } from "./partners.controller";
import { PartnersService } from "./partners.service";

@Module({
	imports: [TypeOrmModule.forFeature([Partner])],
	controllers: [PartnersController],
	providers: [PartnersService, ApiKeyGuard],
	exports: [PartnersService, ApiKeyGuard],
})
export class PartnersModule {}
