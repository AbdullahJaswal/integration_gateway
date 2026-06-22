import { ApiProperty } from "@nestjs/swagger";
import { JobStatus } from "../entities/job.entity";

export class JobAcceptedDto {
	@ApiProperty()
	jobId: string;

	@ApiProperty({ enum: JobStatus, enumName: "JobStatus" })
	status: JobStatus;

	@ApiProperty()
	reference: string;

	@ApiProperty({
		description: "True when an idempotent replay returned an existing job.",
	})
	replayed: boolean;

	@ApiProperty({ format: "date-time" })
	createdAt: Date;
}

export class JobSummaryDto {
	@ApiProperty()
	id: string;

	@ApiProperty({ enum: JobStatus, enumName: "JobStatus" })
	status: JobStatus;

	@ApiProperty()
	reference: string;

	@ApiProperty({ type: String, nullable: true })
	failureReason: string | null;

	@ApiProperty({ format: "date-time" })
	createdAt: Date;

	@ApiProperty({ format: "date-time" })
	updatedAt: Date;
}

export class JobListDto {
	@ApiProperty({ type: [JobSummaryDto] })
	jobs: JobSummaryDto[];

	@ApiProperty()
	total: number;

	@ApiProperty()
	limit: number;

	@ApiProperty()
	offset: number;
}

export class AttachmentDto {
	@ApiProperty()
	id: string;

	@ApiProperty()
	filename: string;

	@ApiProperty()
	mimeType: string;

	@ApiProperty()
	size: number;
}

export class ReportDto {
	@ApiProperty()
	id: string;

	@ApiProperty()
	filename: string;

	@ApiProperty()
	mimeType: string;

	@ApiProperty()
	size: number;

	@ApiProperty()
	checksum: string;

	@ApiProperty({ description: "Short-lived signed link to the report PDF." })
	downloadUrl: string;

	@ApiProperty({ format: "date-time" })
	expiresAt: string;

	@ApiProperty({ format: "date-time" })
	createdAt: Date;
}

export class JobDetailDto {
	@ApiProperty()
	id: string;

	@ApiProperty({ enum: JobStatus, enumName: "JobStatus" })
	status: JobStatus;

	@ApiProperty()
	reference: string;

	@ApiProperty({ type: "object", additionalProperties: true })
	metadata: Record<string, unknown>;

	@ApiProperty({ type: String, nullable: true })
	failureReason: string | null;

	@ApiProperty({ type: [AttachmentDto] })
	attachments: AttachmentDto[];

	@ApiProperty({ type: ReportDto, nullable: true })
	report: ReportDto | null;

	@ApiProperty({ format: "date-time" })
	createdAt: Date;

	@ApiProperty({ format: "date-time" })
	updatedAt: Date;
}

export class RedeliverResultDto {
	@ApiProperty()
	deliveryId: string;

	@ApiProperty()
	eventType: string;

	@ApiProperty()
	status: string;
}
