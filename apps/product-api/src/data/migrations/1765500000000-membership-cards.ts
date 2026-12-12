import { MigrationInterface, QueryRunner } from 'typeorm';

export class MembershipCards1765500000000 implements MigrationInterface {
    public name = 'MembershipCards1765500000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "membership_card" (
                "id" integer PRIMARY KEY AUTOINCREMENT NOT NULL,
                "account" varchar NOT NULL,
                "shop" varchar NOT NULL,
                "name" varchar NOT NULL,
                "format" varchar NOT NULL,
                "code" text NOT NULL,
                "details" text NOT NULL DEFAULT (''),
                "created_at" datetime NOT NULL
            )
        `);
        await queryRunner.query('CREATE INDEX "idx_membership_card_account" ON "membership_card" ("account")');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('DROP INDEX "idx_membership_card_account"');
        await queryRunner.query('DROP TABLE "membership_card"');
    }
}
