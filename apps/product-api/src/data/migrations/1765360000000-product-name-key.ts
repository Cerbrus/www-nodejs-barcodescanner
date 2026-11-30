import { MigrationInterface, QueryRunner } from 'typeorm';

import { productNameKey } from '@barcodescanner/shared';

export class ProductNameKey1765360000000 implements MigrationInterface {
    public name = 'ProductNameKey1765360000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "catalog_item" ADD COLUMN "name_key" varchar NOT NULL DEFAULT ('')`);
        const products = (await queryRunner.query('SELECT "id", "name" FROM "catalog_item"')) as Array<{
            id: number;
            name: string;
        }>;
        for (const { id, name } of products) {
            await queryRunner.query('UPDATE "catalog_item" SET "name_key" = ? WHERE "id" = ?', [
                productNameKey(name),
                id
            ]);
        }
        await queryRunner.query('CREATE UNIQUE INDEX "uq_catalog_item_name_key" ON "catalog_item" ("name_key")');
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('DROP INDEX "uq_catalog_item_name_key"');
        await queryRunner.query('ALTER TABLE "catalog_item" DROP COLUMN "name_key"');
    }
}
