import { MigrationInterface, QueryRunner } from 'typeorm';

export class BarcodeProposal1765200000000 implements MigrationInterface {
    public name = 'BarcodeProposal1765200000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "barcode" ADD COLUMN "proposal" text');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "barcode" DROP COLUMN "proposal"');
    }
}
