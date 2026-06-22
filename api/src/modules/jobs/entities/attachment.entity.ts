import {
	Column,
	CreateDateColumn,
	Entity,
	Index,
	PrimaryGeneratedColumn,
} from "typeorm";

@Entity("attachments")
export class Attachment {
	@PrimaryGeneratedColumn("uuid")
	id: string;

	@Index("IDX_attachments_job")
	@Column({ name: "job_id" })
	jobId: string;

	@Column()
	filename: string;

	@Column({ name: "mime_type" })
	mimeType: string;

	@Column({ type: "int" })
	size: number;

	@Column({ name: "storage_key" })
	storageKey: string;

	@CreateDateColumn({ name: "created_at" })
	createdAt: Date;
}
