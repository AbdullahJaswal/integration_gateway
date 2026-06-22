import type { MigrationInterface, QueryRunner } from "typeorm";

export class CreateJobsAndAttachments1782063273000
	implements MigrationInterface
{
	async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			CREATE TYPE "jobs_status_enum" AS ENUM ('pending', 'processing', 'completed', 'failed')
		`);
		await queryRunner.query(`
			CREATE TABLE "jobs" (
				"id" uuid NOT NULL DEFAULT gen_random_uuid(),
				"partner_id" uuid NOT NULL,
				"status" "jobs_status_enum" NOT NULL DEFAULT 'pending',
				"idempotency_key" character varying,
				"callback_url" character varying NOT NULL,
				"reference" character varying NOT NULL,
				"metadata" jsonb NOT NULL DEFAULT '{}',
				"created_at" TIMESTAMP NOT NULL DEFAULT now(),
				"updated_at" TIMESTAMP NOT NULL DEFAULT now(),
				CONSTRAINT "PK_jobs" PRIMARY KEY ("id"),
				CONSTRAINT "FK_jobs_partner" FOREIGN KEY ("partner_id") REFERENCES "partners" ("id") ON DELETE CASCADE
			)
		`);
		await queryRunner.query(`
			CREATE UNIQUE INDEX "UQ_jobs_partner_idempotency" ON "jobs" ("partner_id", "idempotency_key") WHERE "idempotency_key" IS NOT NULL
		`);
		await queryRunner.query(`
			CREATE INDEX "IDX_jobs_partner" ON "jobs" ("partner_id")
		`);
		await queryRunner.query(`
			CREATE TABLE "attachments" (
				"id" uuid NOT NULL DEFAULT gen_random_uuid(),
				"job_id" uuid NOT NULL,
				"filename" character varying NOT NULL,
				"mime_type" character varying NOT NULL,
				"size" integer NOT NULL,
				"storage_key" character varying NOT NULL,
				"created_at" TIMESTAMP NOT NULL DEFAULT now(),
				CONSTRAINT "PK_attachments" PRIMARY KEY ("id"),
				CONSTRAINT "FK_attachments_job" FOREIGN KEY ("job_id") REFERENCES "jobs" ("id") ON DELETE CASCADE
			)
		`);
		await queryRunner.query(`
			CREATE INDEX "IDX_attachments_job" ON "attachments" ("job_id")
		`);
	}

	async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`DROP TABLE "attachments"`);
		await queryRunner.query(`DROP TABLE "jobs"`);
		await queryRunner.query(`DROP TYPE "jobs_status_enum"`);
	}
}
