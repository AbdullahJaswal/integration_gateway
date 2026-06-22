import {
	Column,
	CreateDateColumn,
	Entity,
	Index,
	PrimaryGeneratedColumn,
	UpdateDateColumn,
} from "typeorm";

export enum JobStatus {
	Pending = "pending",
	Processing = "processing",
	Completed = "completed",
	Failed = "failed",
}

@Entity("jobs")
// Prevents a partner from reusing the same retry key twice. Jobs sent without a key are not affected.
@Index("UQ_jobs_partner_idempotency", ["partnerId", "idempotencyKey"], {
	unique: true,
	where: '"idempotency_key" IS NOT NULL',
})
export class Job {
	@PrimaryGeneratedColumn("uuid")
	id: string;

	@Index("IDX_jobs_partner")
	@Column({ name: "partner_id" })
	partnerId: string;

	@Column({ type: "enum", enum: JobStatus, default: JobStatus.Pending })
	status: JobStatus;

	// Keep the explicit "varchar" type. Without it the app fails to start, because the database layer cannot determine the type of a field that may be empty.
	@Column({ name: "idempotency_key", type: "varchar", nullable: true })
	idempotencyKey: string | null;

	@Column({ name: "callback_url" })
	callbackUrl: string;

	@Column()
	reference: string;

	@Column({ type: "jsonb", default: {} })
	metadata: Record<string, unknown>;

	@Column({ name: "failure_reason", type: "text", nullable: true })
	failureReason: string | null;

	@CreateDateColumn({ name: "created_at" })
	createdAt: Date;

	@UpdateDateColumn({ name: "updated_at" })
	updatedAt: Date;
}
