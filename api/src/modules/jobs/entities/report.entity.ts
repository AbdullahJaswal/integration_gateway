import {
	Column,
	CreateDateColumn,
	Entity,
	Index,
	PrimaryGeneratedColumn,
} from "typeorm";

@Entity("reports")
export class Report {
	@PrimaryGeneratedColumn("uuid")
	id: string;

	@Index("UQ_reports_job", { unique: true })
	@Column({ name: "job_id" })
	jobId: string;

	@Column()
	filename: string;

	@Column({ name: "mime_type" })
	mimeType: string;

	@Column({ type: "int" })
	size: number;

	@Column()
	checksum: string;

	@Column({ name: "storage_key" })
	storageKey: string;

	@CreateDateColumn({ name: "created_at" })
	createdAt: Date;
}
