import { OnWorkerEvent, Processor, WorkerHost } from "@nestjs/bullmq";
import type { Job as QueueJob } from "bullmq";
import { JobsService } from "./jobs.service";

interface JobData {
	jobId: string;
}

@Processor("jobs")
export class JobsProcessor extends WorkerHost {
	constructor(private readonly jobsService: JobsService) {
		super();
	}

	async process(job: QueueJob<JobData>): Promise<void> {
		await this.jobsService.runProcessing(job.data.jobId);
	}

	@OnWorkerEvent("failed")
	async onFailed(job: QueueJob<JobData>, error: Error): Promise<void> {
		// This runs after every failed attempt, so wait until all retries are used up before marking the job as failed.
		const maxAttempts = job.opts.attempts ?? 1;
		if (job.attemptsMade >= maxAttempts) {
			await this.jobsService.markFailed(
				job.data.jobId,
				error?.message ?? "processing failed",
			);
		}
	}
}
