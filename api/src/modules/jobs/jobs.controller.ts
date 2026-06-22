import {
	BadRequestException,
	Body,
	ConflictException,
	Controller,
	FileTypeValidator,
	Get,
	Headers,
	HttpCode,
	HttpStatus,
	MaxFileSizeValidator,
	NotFoundException,
	Param,
	ParseFilePipe,
	PayloadTooLargeException,
	Post,
	Query,
	UnsupportedMediaTypeException,
	UploadedFiles,
	UseGuards,
	UseInterceptors,
} from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import {
	ApiBody,
	ApiConsumes,
	ApiCreatedResponse,
	ApiHeader,
	ApiOkResponse,
	ApiOperation,
	ApiQuery,
	ApiResponse,
	ApiSecurity,
	ApiTags,
} from "@nestjs/swagger";
import { plainToInstance } from "class-transformer";
import { type ValidationError, validate } from "class-validator";
import { CurrentPartner } from "../../common/decorators/current-partner.decorator";
import { ApiKeyGuard } from "../../common/guards/api-key.guard";
import type { Partner } from "../partners/entities/partner.entity";
import { DownloadService } from "../reports/download.service";
import { WebhooksService } from "../webhooks/webhooks.service";
import {
	JobAcceptedDto,
	JobDetailDto,
	JobListDto,
	RedeliverResultDto,
} from "./dto/job-responses.dto";
import { SubmitJobBodyDto, SubmitJobMetadataDto } from "./dto/submit-job.dto";
import { JobStatus } from "./entities/job.entity";
import { JobsService } from "./jobs.service";

const MAX_FILE_SIZE = 25 * 1024 * 1024;
const MAX_TOTAL_SIZE = 100 * 1024 * 1024;
const MAX_FILES = 10;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

@ApiTags("jobs")
@ApiSecurity("api-key")
@Controller("jobs")
@UseGuards(ApiKeyGuard)
export class JobsController {
	constructor(
		private readonly jobsService: JobsService,
		private readonly webhooks: WebhooksService,
		private readonly downloads: DownloadService,
	) {}

	@Post()
	@HttpCode(HttpStatus.ACCEPTED)
	@ApiOperation({
		operationId: "submitJob",
		summary: "Submit a job (metadata part + one or more files)",
	})
	@ApiConsumes("multipart/form-data")
	@ApiBody({ type: SubmitJobBodyDto })
	@ApiHeader({
		name: "idempotency-key",
		required: false,
		description: "Retry-safe key. A replay returns the original job.",
	})
	@ApiResponse({ status: 202, type: JobAcceptedDto })
	@UseInterceptors(FilesInterceptor("files"))
	async submit(
		@CurrentPartner() partner: Partner,
		@UploadedFiles(
			new ParseFilePipe({
				validators: [
					new MaxFileSizeValidator({ maxSize: MAX_FILE_SIZE }),
					new FileTypeValidator({ fileType: /(png|jpe?g|pdf)/ }),
				],
				exceptionFactory: fileValidationException,
			}),
		)
		files: Express.Multer.File[],
		@Body("metadata") metadataRaw: string,
		@Headers("idempotency-key") idempotencyKey: string,
	) {
		if (files.length > MAX_FILES) {
			throw new PayloadTooLargeException(`too many files (max ${MAX_FILES})`);
		}
		const totalSize = files.reduce((sum, file) => sum + file.size, 0);
		if (totalSize > MAX_TOTAL_SIZE) {
			throw new PayloadTooLargeException(
				`total upload exceeds the ${MAX_TOTAL_SIZE}-byte limit`,
			);
		}

		// Validate the required fields, but store the original object as-is so any extra fields the partner sent are preserved.
		const metadata = parseMetadata(metadataRaw);
		const dto = plainToInstance(SubmitJobMetadataDto, metadata);
		const errors = await validate(dto);
		if (errors.length > 0) {
			throw new BadRequestException(flattenErrors(errors));
		}

		const { job, replayed } = await this.jobsService.create({
			partnerId: partner.id,
			idempotencyKey: idempotencyKey?.trim() ? idempotencyKey.trim() : null,
			callbackUrl: dto.callbackUrl,
			reference: dto.reference,
			metadata,
			files: files.map((file) => ({
				filename: file.originalname,
				mimeType: file.mimetype,
				size: file.size,
				buffer: file.buffer,
			})),
		});

		return {
			jobId: job.id,
			status: job.status,
			reference: job.reference,
			replayed,
			createdAt: job.createdAt,
		};
	}

	@Get()
	@ApiOperation({ operationId: "listJobs", summary: "List the partner's jobs" })
	@ApiQuery({ name: "limit", required: false, type: Number })
	@ApiQuery({ name: "offset", required: false, type: Number })
	@ApiOkResponse({ type: JobListDto })
	async list(
		@CurrentPartner() partner: Partner,
		@Query("limit") limitRaw?: string,
		@Query("offset") offsetRaw?: string,
	) {
		const limit = clamp(
			Number.parseInt(limitRaw ?? "", 10) || DEFAULT_LIMIT,
			1,
			MAX_LIMIT,
		);
		const offset = Math.max(Number.parseInt(offsetRaw ?? "", 10) || 0, 0);
		const { jobs, total } = await this.jobsService.listForPartner(
			partner.id,
			limit,
			offset,
		);
		return {
			jobs: jobs.map((job) => ({
				id: job.id,
				status: job.status,
				reference: job.reference,
				failureReason: job.failureReason,
				createdAt: job.createdAt,
				updatedAt: job.updatedAt,
			})),
			total,
			limit,
			offset,
		};
	}

	@Get(":id")
	@ApiOperation({ operationId: "getJob", summary: "Get a job by id" })
	@ApiOkResponse({ type: JobDetailDto })
	async status(@CurrentPartner() partner: Partner, @Param("id") id: string) {
		const job = await this.jobsService.findForPartner(partner.id, id);
		if (!job) {
			throw new NotFoundException(`job ${id} not found`);
		}
		const attachments = await this.jobsService.listAttachments(job.id);
		const report =
			job.status === JobStatus.Completed
				? await this.jobsService.findReport(job.id)
				: null;
		const link = report ? this.downloads.createLink(report.id) : null;
		return {
			id: job.id,
			status: job.status,
			reference: job.reference,
			metadata: job.metadata,
			failureReason: job.failureReason,
			attachments: attachments.map((attachment) => ({
				id: attachment.id,
				filename: attachment.filename,
				mimeType: attachment.mimeType,
				size: attachment.size,
			})),
			report:
				report && link
					? {
							id: report.id,
							filename: report.filename,
							mimeType: report.mimeType,
							size: report.size,
							checksum: report.checksum,
							downloadUrl: link.url,
							expiresAt: link.expiresAt,
							createdAt: report.createdAt,
						}
					: null,
			createdAt: job.createdAt,
			updatedAt: job.updatedAt,
		};
	}

	@Post(":id/redeliver")
	@ApiOperation({
		operationId: "redeliverJob",
		summary: "Re-trigger the webhook for a terminal job",
	})
	@ApiCreatedResponse({ type: RedeliverResultDto })
	async redeliver(@CurrentPartner() partner: Partner, @Param("id") id: string) {
		const job = await this.jobsService.findForPartner(partner.id, id);
		if (!job) {
			throw new NotFoundException(`job ${id} not found`);
		}
		if (job.status !== JobStatus.Completed && job.status !== JobStatus.Failed) {
			throw new ConflictException("job is not in a terminal state");
		}
		const delivery = await this.webhooks.redeliver(job);
		return {
			deliveryId: delivery.id,
			eventType: delivery.eventType,
			status: delivery.status,
		};
	}
}

function parseMetadata(raw: string): Record<string, unknown> {
	if (typeof raw !== "string" || raw.trim() === "") {
		throw new BadRequestException(
			'the "metadata" part is required and must be a JSON object',
		);
	}
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		throw new BadRequestException('the "metadata" part must be valid JSON');
	}
	if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
		throw new BadRequestException('the "metadata" part must be a JSON object');
	}
	return parsed as Record<string, unknown>;
}

function flattenErrors(errors: ValidationError[]): string[] {
	return errors.flatMap((error) => Object.values(error.constraints ?? {}));
}

function fileValidationException(error: string) {
	if (error.includes("size")) {
		return new PayloadTooLargeException(error);
	}
	if (error.includes("type")) {
		return new UnsupportedMediaTypeException(error);
	}
	return new BadRequestException(error);
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max);
}
