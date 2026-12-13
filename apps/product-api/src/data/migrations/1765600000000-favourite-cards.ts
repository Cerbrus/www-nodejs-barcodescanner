import { MigrationInterface, QueryRunner } from 'typeorm';

export class FavouriteCards1765600000000 implements MigrationInterface {
    public name = 'FavouriteCards1765600000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "membership_card" ADD COLUMN "favourite" boolean NOT NULL DEFAULT (0)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('ALTER TABLE "membership_card" DROP COLUMN "favourite"');
    }
}
