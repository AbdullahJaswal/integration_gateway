import { createReadStream, existsSync } from "node:fs";
import {
	Controller,
	Get,
	NotFoundException,
	Param,
	Query,
	StreamableFile,
	UnauthorizedException,
} from "@nestjs/common";
import {
	ApiOkResponse,
	ApiOperation,
	ApiProduces,
	ApiQuery,
	ApiTags,
} from "@nestjs/swagger";
import { InjectRepository } from "@nestjs/typeorm";
import type { Repository } from "typeorm";
import { Report } from "../jobs/entities/report.entity";
import { StorageService } from "../storage/storage.service";
import { DownloadService } from "./download.service";

@ApiTags("reports")
@Controller("reports")
export class ReportsController {
	constructor(
		@InjectRepository(Report) private readonly reports: Repository<Report>,
		private readonly storage: StorageService,
		private readonly downloads: DownloadService,
	) {}

	@Get(":id/download")
	@ApiOperation({
		operationId: "downloadReport",
		summary: "Download a report PDF via a signed link",
	})
	@ApiQuery({ name: "expires", required: true, type: Number })
	@ApiQuery({ name: "signature", required: true, type: String })
	@ApiProduces("application/pdf")
	@ApiOkResponse({ schema: { type: "string", format: "binary" } })
	async download(
		@Param("id") id: string,
		@Query("expires") expires: string,
		@Query("signature") signature: string,
	): Promise<StreamableFile> {
		if (!this.downloads.verify(id, Number(expires), signature ?? "")) {
			throw new UnauthorizedException("invalid or expired download link");
		}
		const report = await this.reports.findOne({ where: { id } });
		if (!report) {
			throw new NotFoundException("report not found");
		}
		const path = this.storage.resolve(report.storageKey);
		if (!existsSync(path)) {
			throw new NotFoundException("report file not found");
		}
		return new StreamableFile(createReadStream(path), {
			type: report.mimeType,
			disposition: `attachment; filename="${report.filename}"`,
		});
	}
}
