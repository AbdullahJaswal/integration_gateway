import {
	Column,
	CreateDateColumn,
	Entity,
	PrimaryGeneratedColumn,
	UpdateDateColumn,
} from "typeorm";

@Entity({ name: "partners" })
export class Partner {
	@PrimaryGeneratedColumn("uuid")
	id: string;

	@Column()
	name: string;

	@Column({ name: "api_key_hash", unique: true })
	apiKeyHash: string;

	@Column({ name: "webhook_secret" })
	webhookSecret: string;

	@Column({ name: "is_active", default: true })
	isActive: boolean;

	@CreateDateColumn({ name: "created_at" })
	createdAt: Date;

	@UpdateDateColumn({ name: "updated_at" })
	updatedAt: Date;
}
