import { BullModule } from "@nestjs/bullmq";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { PartnersModule } from "../partners/partners.module";
import { ReportsModule } from "../reports/reports.module";
import { StorageModule } from "../storage/storage.module";
import { WebhooksModule } from "../webhooks/webhooks.module";
import { Attachment } from "./entities/attachment.entity";
import { Job } from "./entities/job.entity";
import { Report } from "./entities/report.entity";
import { JobsController } from "./jobs.controller";
import { JobsProcessor } from "./jobs.processor";
import { JobsService } from "./jobs.service";
import { ReportService } from "./report.service";

@Module({
	imports: [
		TypeOrmModule.forFeature([Job, Attachment, Report]),
		BullModule.registerQueue({
			name: "jobs",
			defaultJobOptions: {
				attempts: 3,
				backoff: { type: "exponential", delay: 5000 },
				removeOnComplete: true,
				removeOnFail: false,
			},
		}),
		PartnersModule,
		StorageModule,
		ReportsModule,
		WebhooksModule,
	],
	controllers: [JobsController],
	providers: [JobsService, JobsProcessor, ReportService],
})
export class JobsModule {}
