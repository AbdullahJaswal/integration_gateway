import { join } from "node:path";
import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { TypeOrmModule, type TypeOrmModuleOptions } from "@nestjs/typeorm";
import { JobsModule } from "./modules/jobs/jobs.module";
import { PartnersModule } from "./modules/partners/partners.module";
import { ReportsModule } from "./modules/reports/reports.module";
import { WebhooksModule } from "./modules/webhooks/webhooks.module";

@Module({
	imports: [
		ConfigModule.forRoot({ isGlobal: true }),
		TypeOrmModule.forRootAsync({
			inject: [ConfigService],
			useFactory: (configService: ConfigService): TypeOrmModuleOptions => ({
				type: "postgres",
				host: configService.getOrThrow<string>("DB_HOST"),
				port: Number(configService.getOrThrow<string>("DB_PORT")),
				username: configService.getOrThrow<string>("DB_USERNAME"),
				password: configService.getOrThrow<string>("DB_PASSWORD"),
				database: configService.getOrThrow<string>("DB_NAME"),
				autoLoadEntities: true,
				synchronize: false,
				migrations: [join(__dirname, "database", "migrations", "*{.ts,.js}")],
				migrationsRun: true,
			}),
		}),
		BullModule.forRootAsync({
			inject: [ConfigService],
			useFactory: (configService: ConfigService) => ({
				connection: {
					host: configService.getOrThrow<string>("REDIS_HOST"),
					port: Number(configService.getOrThrow<string>("REDIS_PORT")),
				},
			}),
		}),
		JobsModule,
		PartnersModule,
		ReportsModule,
		WebhooksModule,
	],
})
export class AppModule {}
