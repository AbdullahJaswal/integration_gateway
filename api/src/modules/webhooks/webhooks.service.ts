import { InjectQueue } from "@nestjs/bullmq";
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import type { Queue } from "bullmq";
import type { Repository } from "typeorm";
import { Job, JobStatus } from "../jobs/entities/job.entity";
import { Report } from "../jobs/entities/report.entity";
import { Partner } from "../partners/entities/partner.entity";
import { DownloadService } from "../reports/download.service";
import {
	WebhookDelivery,
	WebhookStatus,
} from "./entities/webhook-delivery.entity";
import { signWebhook } from "./signature";

const WEBHOOK_TIMEOUT_MS = 10000;

export type WebhookEventType = "job.completed" | "job.failed";

@Injectable()
export class WebhooksService {
	constructor(
		@InjectRepository(WebhookDelivery)
		private readonly deliveries: Repository<WebhookDelivery>,
		@InjectRepository(Job) private readonly jobs: Repository<Job>,
		@InjectRepository(Partner) private readonly partners: Repository<Partner>,
		@InjectRepository(Report) private readonly reports: Repository<Report>,
		@InjectQueue("webhooks") private readonly queue: Queue,
		private readonly downloads: DownloadService,
	) {}

	async enqueueForJob(
		jobId: string,
		eventType: WebhookEventType,
	): Promise<void> {
		const job = await this.jobs.findOne({ where: { id: jobId } });
		if (!job) {
			return;
		}
		await this.schedule(job, eventType);
	}

	async redeliver(job: Job): Promise<WebhookDelivery> {
		const eventType: WebhookEventType =
			job.status === JobStatus.Failed ? "job.failed" : "job.completed";
		return this.schedule(job, eventType);
	}

	async deliver(deliveryId: string): Promise<void> {
		const delivery = await this.deliveries.findOne({
			where: { id: deliveryId },
		});
		if (!delivery || delivery.status === WebhookStatus.Delivered) {
			return;
		}
		await this.deliveries.increment({ id: deliveryId }, "attempts", 1);

		const job = await this.jobs.findOne({ where: { id: delivery.jobId } });
		const partner = job
			? await this.partners.findOne({ where: { id: job.partnerId } })
			: null;
		if (!job || !partner) {
			await this.deliveries.update(
				{ id: deliveryId },
				{ status: WebhookStatus.Dead, lastError: "job or partner not found" },
			);
			return;
		}

		const report =
			job.status === JobStatus.Completed
				? await this.reports.findOne({ where: { jobId: job.id } })
				: null;

		const body = JSON.stringify(this.buildPayload(delivery, job, report));
		const timestamp = Math.floor(Date.now() / 1000);
		const signature = signWebhook(partner.webhookSecret, timestamp, body);

		let response: Response;
		try {
			response = await postWithTimeout(delivery.url, body, {
				"content-type": "application/json",
				"x-webhook-id": delivery.id,
				"x-webhook-event": delivery.eventType,
				"x-webhook-signature": `t=${timestamp},v1=${signature}`,
			});
		} catch (error) {
			await this.deliveries.update(
				{ id: deliveryId },
				{ lastError: toMessage(error) },
			);
			throw error;
		}

		if (response.status >= 200 && response.status < 300) {
			await this.deliveries.update(
				{ id: deliveryId },
				{
					status: WebhookStatus.Delivered,
					lastStatusCode: response.status,
					lastError: null,
					deliveredAt: new Date(),
				},
			);
			return;
		}

		await this.deliveries.update(
			{ id: deliveryId },
			{
				lastStatusCode: response.status,
				lastError: `responded ${response.status}`,
			},
		);
		throw new Error(`webhook responded ${response.status}`);
	}

	async markDead(deliveryId: string, reason: string): Promise<void> {
		await this.deliveries.update(
			{ id: deliveryId },
			{ status: WebhookStatus.Dead, lastError: reason },
		);
	}

	private async schedule(
		job: Job,
		eventType: WebhookEventType,
	): Promise<WebhookDelivery> {
		const delivery = await this.deliveries.save(
			this.deliveries.create({
				jobId: job.id,
				eventType,
				url: job.callbackUrl,
				status: WebhookStatus.Pending,
			}),
		);
		await this.queue.add("deliver", { deliveryId: delivery.id });
		return delivery;
	}

	private buildPayload(
		delivery: WebhookDelivery,
		job: Job,
		report: Report | null,
	): Record<string, unknown> {
		const data: Record<string, unknown> = {
			jobId: job.id,
			reference: job.reference,
			status: job.status,
			failureReason: job.failureReason ?? null,
			report: null,
		};
		if (report) {
			const link = this.downloads.createLink(report.id);
			data.report = {
				id: report.id,
				filename: report.filename,
				mimeType: report.mimeType,
				size: report.size,
				checksum: report.checksum,
				downloadUrl: link.url,
				expiresAt: link.expiresAt,
			};
		}
		return {
			id: delivery.id,
			type: delivery.eventType,
			createdAt: new Date().toISOString(),
			data,
		};
	}
}

async function postWithTimeout(
	url: string,
	body: string,
	headers: Record<string, string>,
): Promise<Response> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT_MS);
	try {
		return await fetch(url, {
			method: "POST",
			headers,
			body,
			signal: controller.signal,
		});
	} finally {
		clearTimeout(timer);
	}
}

function toMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}
