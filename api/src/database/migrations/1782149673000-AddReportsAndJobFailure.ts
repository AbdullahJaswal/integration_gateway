import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddReportsAndJobFailure1782149673000
	implements MigrationInterface
{
	async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			`ALTER TABLE "jobs" ADD COLUMN "failure_reason" text`,
		);
		await queryRunner.query(`
			CREATE TABLE "reports" (
				"id" uuid NOT NULL DEFAULT gen_random_uuid(),
				"job_id" uuid NOT NULL,
				"filename" character varying NOT NULL,
				"mime_type" character varying NOT NULL,
				"size" integer NOT NULL,
				"checksum" character varying NOT NULL,
				"storage_key" character varying NOT NULL,
				"created_at" TIMESTAMP NOT NULL DEFAULT now(),
				CONSTRAINT "PK_reports" PRIMARY KEY ("id"),
				CONSTRAINT "UQ_reports_job" UNIQUE ("job_id"),
				CONSTRAINT "FK_reports_job" FOREIGN KEY ("job_id") REFERENCES "jobs" ("id") ON DELETE CASCADE
			)
		`);
	}

	async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`DROP TABLE "reports"`);
		await queryRunner.query(`ALTER TABLE "jobs" DROP COLUMN "failure_reason"`);
	}
}
