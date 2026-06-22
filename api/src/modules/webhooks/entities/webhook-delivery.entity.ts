import {
	Column,
	CreateDateColumn,
	Entity,
	Index,
	PrimaryGeneratedColumn,
	UpdateDateColumn,
} from "typeorm";

export enum WebhookStatus {
	Pending = "pending",
	Delivered = "delivered",
	Dead = "dead",
}

@Entity("webhook_deliveries")
export class WebhookDelivery {
	@PrimaryGeneratedColumn("uuid")
	id: string;

	@Index("IDX_webhook_deliveries_job")
	@Column({ name: "job_id" })
	jobId: string;

	@Column({ name: "event_type" })
	eventType: string;

	@Column()
	url: string;

	@Column({ type: "enum", enum: WebhookStatus, default: WebhookStatus.Pending })
	status: WebhookStatus;

	@Column({ type: "int", default: 0 })
	attempts: number;

	@Column({ name: "last_status_code", type: "int", nullable: true })
	lastStatusCode: number | null;

	@Column({ name: "last_error", type: "text", nullable: true })
	lastError: string | null;

	@Column({ name: "delivered_at", type: "timestamp", nullable: true })
	deliveredAt: Date | null;

	@CreateDateColumn({ name: "created_at" })
	createdAt: Date;

	@UpdateDateColumn({ name: "updated_at" })
	updatedAt: Date;
}
