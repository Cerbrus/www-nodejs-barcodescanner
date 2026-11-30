import { MigrationInterface, QueryRunner } from 'typeorm';

export class ScanSentAt1765340000000 implements MigrationInterface {
    public name = 'ScanSentAt1765340000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "scan" ADD COLUMN "sent_at" datetime');
        await queryRunner.query(
            `UPDATE "scan" SET "sent_at" = "created_at" WHERE "result" IN ('recipe', 'recipe_partial')`
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "scan" DROP COLUMN "sent_at"');
    }
}
