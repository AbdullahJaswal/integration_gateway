import type { MigrationInterface, QueryRunner } from "typeorm";

export class AddWebhooksAndPartnerSecret1782236073000
	implements MigrationInterface
{
	async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(
			`ALTER TABLE "partners" ADD COLUMN "webhook_secret" character varying NOT NULL DEFAULT md5(random()::text || random()::text)`,
		);
		await queryRunner.query(
			`ALTER TABLE "partners" ALTER COLUMN "webhook_secret" DROP DEFAULT`,
		);
		await queryRunner.query(
			`CREATE TYPE "webhook_deliveries_status_enum" AS ENUM ('pending', 'delivered', 'dead')`,
		);
		await queryRunner.query(`
			CREATE TABLE "webhook_deliveries" (
				"id" uuid NOT NULL DEFAULT gen_random_uuid(),
				"job_id" uuid NOT NULL,
				"event_type" character varying NOT NULL,
				"url" character varying NOT NULL,
				"status" "webhook_deliveries_status_enum" NOT NULL DEFAULT 'pending',
				"attempts" integer NOT NULL DEFAULT 0,
				"last_status_code" integer,
				"last_error" text,
				"delivered_at" TIMESTAMP,
				"created_at" TIMESTAMP NOT NULL DEFAULT now(),
				"updated_at" TIMESTAMP NOT NULL DEFAULT now(),
				CONSTRAINT "PK_webhook_deliveries" PRIMARY KEY ("id"),
				CONSTRAINT "FK_webhook_deliveries_job" FOREIGN KEY ("job_id") REFERENCES "jobs" ("id") ON DELETE CASCADE
			)
		`);
		await queryRunner.query(
			`CREATE INDEX "IDX_webhook_deliveries_job" ON "webhook_deliveries" ("job_id")`,
		);
	}

	async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`DROP TABLE "webhook_deliveries"`);
		await queryRunner.query(`DROP TYPE "webhook_deliveries_status_enum"`);
		await queryRunner.query(
			`ALTER TABLE "partners" DROP COLUMN "webhook_secret"`,
		);
	}
}
