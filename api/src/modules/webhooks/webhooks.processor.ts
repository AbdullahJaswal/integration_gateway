import { OnWorkerEvent, Processor, WorkerHost } from "@nestjs/bullmq";
import type { Job as QueueJob } from "bullmq";
import { WebhooksService } from "./webhooks.service";

interface DeliveryData {
	deliveryId: string;
}

@Processor("webhooks")
export class WebhooksProcessor extends WorkerHost {
	constructor(private readonly webhooks: WebhooksService) {
		super();
	}

	async process(job: QueueJob<DeliveryData>): Promise<void> {
		await this.webhooks.deliver(job.data.deliveryId);
	}

	@OnWorkerEvent("failed")
	async onFailed(job: QueueJob<DeliveryData>, error: Error): Promise<void> {
		// This runs after every failed attempt. Only once all retries are used up do we mark the delivery as permanently failed.
		const maxAttempts = job.opts.attempts ?? 1;
		if (job.attemptsMade >= maxAttempts) {
			await this.webhooks.markDead(
				job.data.deliveryId,
				error?.message ?? "delivery failed",
			);
		}
	}
}
