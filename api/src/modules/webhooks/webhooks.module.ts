import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Job } from "../jobs/entities/job.entity";
import { Report } from "../jobs/entities/report.entity";
import { Partner } from "../partners/entities/partner.entity";
import { ReportsModule } from "../reports/reports.module";
import { WebhookDelivery } from "./entities/webhook-delivery.entity";
import { WebhooksProcessor } from "./webhooks.processor";
import { WebhooksService } from "./webhooks.service";

@Module({
	imports: [
		TypeOrmModule.forFeature([WebhookDelivery, Job, Partner, Report]),
		BullModule.registerQueue({
			name: "webhooks",
			defaultJobOptions: {
				attempts: 5,
				backoff: { type: "exponential", delay: 5000 },
				removeOnComplete: true,
				removeOnFail: false,
			},
		}),
		ReportsModule,
	],
	providers: [WebhooksService, WebhooksProcessor],
	exports: [WebhooksService],
})
export class WebhooksModule {}
