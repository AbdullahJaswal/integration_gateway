import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Report } from "../jobs/entities/report.entity";
import { StorageModule } from "../storage/storage.module";
import { DownloadService } from "./download.service";
import { ReportsController } from "./reports.controller";

@Module({
	imports: [TypeOrmModule.forFeature([Report]), StorageModule],
	controllers: [ReportsController],
	providers: [DownloadService],
	exports: [DownloadService],
})
export class ReportsModule {}
