import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemarkReceivedAt1765350000000 implements MigrationInterface {
    public name = 'RemarkReceivedAt1765350000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "remark" ADD COLUMN "received_at" datetime');
        await queryRunner.query('UPDATE "remark" SET "received_at" = "created_at"');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "remark" DROP COLUMN "received_at"');
    }
}
