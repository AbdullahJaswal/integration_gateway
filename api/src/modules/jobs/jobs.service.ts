import { createHash, randomUUID } from "node:crypto";
import { InjectQueue } from "@nestjs/bullmq";
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import type { Queue } from "bullmq";
import { DataSource, type Repository } from "typeorm";
import { StorageService } from "../storage/storage.service";
import { WebhooksService } from "../webhooks/webhooks.service";
import { Attachment } from "./entities/attachment.entity";
import { Job, JobStatus } from "./entities/job.entity";
import { Report } from "./entities/report.entity";
import { ReportService } from "./report.service";

const PROCESSING_MIN_MS = 2000;
const PROCESSING_MAX_MS = 10000;
const FAILURE_RATE = 0.2;

interface IncomingAttachment {
	filename: string;
	mimeType: string;
	size: number;
	buffer: Buffer;
}

interface CreateJobParams {
	partnerId: string;
	idempotencyKey: string | null;
	callbackUrl: string;
	reference: string;
	metadata: Record<string, unknown>;
	files: IncomingAttachment[];
}

interface CreateJobResult {
	job: Job;
	replayed: boolean;
}

@Injectable()
export class JobsService {
	constructor(
		@InjectRepository(Job) private readonly jobs: Repository<Job>,
		@InjectRepository(Attachment)
		private readonly attachments: Repository<Attachment>,
		@InjectRepository(Report) private readonly reports: Repository<Report>,
		@InjectQueue("jobs") private readonly queue: Queue,
		private readonly dataSource: DataSource,
		private readonly storage: StorageService,
		private readonly reportService: ReportService,
		private readonly webhooks: WebhooksService,
	) {}

	async create(params: CreateJobParams): Promise<CreateJobResult> {
		if (params.idempotencyKey) {
			const existing = await this.findByIdempotencyKey(
				params.partnerId,
				params.idempotencyKey,
			);
			if (existing) {
				return { job: existing, replayed: true };
			}
		}

		const storedKeys: string[] = [];
		try {
			const job = await this.dataSource.transaction(async (manager) => {
				const jobRepo = manager.getRepository(Job);
				const attachmentRepo = manager.getRepository(Attachment);

				const created = await jobRepo.save(
					jobRepo.create({
						partnerId: params.partnerId,
						idempotencyKey: params.idempotencyKey,
						callbackUrl: params.callbackUrl,
						reference: params.reference,
						metadata: params.metadata,
					}),
				);

				for (const file of params.files) {
					const key = `jobs/${created.id}/${randomUUID()}`;
					await attachmentRepo.save(
						attachmentRepo.create({
							jobId: created.id,
							filename: file.filename,
							mimeType: file.mimeType,
							size: file.size,
							storageKey: key,
						}),
					);
					await this.storage.saveBytes(key, file.buffer);
					storedKeys.push(key);
				}

				return created;
			});

			await this.queue.add("process", { jobId: job.id });
			return { job, replayed: false };
		} catch (error) {
			await Promise.all(storedKeys.map((key) => this.storage.remove(key)));
			// The same request arrived twice at almost the same time. One is rejected as a duplicate, so return the job that was created first.
			if (params.idempotencyKey && isUniqueViolation(error)) {
				const existing = await this.findByIdempotencyKey(
					params.partnerId,
					params.idempotencyKey,
				);
				if (existing) {
					return { job: existing, replayed: true };
				}
			}
			throw error;
		}
	}

	async runProcessing(jobId: string): Promise<void> {
		const job = await this.jobs.findOne({ where: { id: jobId } });
		if (!job || job.status === JobStatus.Completed) {
			return;
		}

		await this.jobs.update(
			{ id: jobId },
			{ status: JobStatus.Processing, failureReason: null },
		);

		await delay(
			PROCESSING_MIN_MS +
				Math.floor(Math.random() * (PROCESSING_MAX_MS - PROCESSING_MIN_MS + 1)),
		);
		if (Math.random() < FAILURE_RATE) {
			throw new Error("simulated processing failure");
		}

		const attachments = await this.listAttachments(jobId);
		const pdf = await this.reportService.generate(job, attachments);
		const checksum = createHash("sha256").update(pdf).digest("hex");
		const key = `reports/${jobId}/${randomUUID()}.pdf`;
		// Save the file first. If the database write then fails, delete the file so no unused files are left behind.
		await this.storage.saveBytes(key, pdf);

		try {
			await this.dataSource.transaction(async (manager) => {
				await manager.getRepository(Report).save(
					manager.getRepository(Report).create({
						jobId,
						filename: `report-${jobId}.pdf`,
						mimeType: "application/pdf",
						size: pdf.byteLength,
						checksum,
						storageKey: key,
					}),
				);
				await manager
					.getRepository(Job)
					.update(
						{ id: jobId },
						{ status: JobStatus.Completed, failureReason: null },
					);
			});
		} catch (error) {
			await this.storage.remove(key);
			throw error;
		}

		await this.webhooks.enqueueForJob(jobId, "job.completed");
	}

	async markFailed(jobId: string, reason: string): Promise<void> {
		const job = await this.jobs.findOne({ where: { id: jobId } });
		if (
			!job ||
			job.status === JobStatus.Completed ||
			job.status === JobStatus.Failed
		) {
			return;
		}
		await this.jobs.update(
			{ id: jobId },
			{ status: JobStatus.Failed, failureReason: reason },
		);
		await this.webhooks.enqueueForJob(jobId, "job.failed");
	}

	findForPartner(partnerId: string, jobId: string): Promise<Job | null> {
		return this.jobs.findOne({ where: { id: jobId, partnerId } });
	}

	async listForPartner(
		partnerId: string,
		limit: number,
		offset: number,
	): Promise<{ jobs: Job[]; total: number }> {
		const [jobs, total] = await this.jobs.findAndCount({
			where: { partnerId },
			order: { createdAt: "DESC" },
			take: limit,
			skip: offset,
		});
		return { jobs, total };
	}

	listAttachments(jobId: string): Promise<Attachment[]> {
		return this.attachments.find({ where: { jobId } });
	}

	findReport(jobId: string): Promise<Report | null> {
		return this.reports.findOne({ where: { jobId } });
	}

	private findByIdempotencyKey(
		partnerId: string,
		idempotencyKey: string,
	): Promise<Job | null> {
		return this.jobs.findOne({ where: { partnerId, idempotencyKey } });
	}
}

function delay(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

function isUniqueViolation(error: unknown): boolean {
	if (typeof error !== "object" || error === null) {
		return false;
	}
	const code =
		(error as { code?: string }).code ??
		(error as { driverError?: { code?: string } }).driverError?.code;
	return code === "23505";
}
