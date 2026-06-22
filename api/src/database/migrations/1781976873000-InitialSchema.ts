import type { MigrationInterface, QueryRunner } from "typeorm";

export class InitialSchema1781976873000 implements MigrationInterface {
	async up(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`
			CREATE TABLE "partners" (
				"id" uuid NOT NULL DEFAULT gen_random_uuid(),
				"name" character varying NOT NULL,
				"api_key_hash" character varying NOT NULL,
				"is_active" boolean NOT NULL DEFAULT true,
				"created_at" TIMESTAMP NOT NULL DEFAULT now(),
				"updated_at" TIMESTAMP NOT NULL DEFAULT now(),
				CONSTRAINT "PK_partners" PRIMARY KEY ("id"),
				CONSTRAINT "UQ_partners_api_key_hash" UNIQUE ("api_key_hash")
			)
		`);
	}

	async down(queryRunner: QueryRunner): Promise<void> {
		await queryRunner.query(`DROP TABLE "partners"`);
	}
}
