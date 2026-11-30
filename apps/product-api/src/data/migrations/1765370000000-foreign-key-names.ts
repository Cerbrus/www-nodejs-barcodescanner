import { MigrationInterface, QueryRunner } from 'typeorm';

interface Rebuild {
    table: string;
    columns: Array<string>;
    definition: string;
    index?: string;
}

const REBUILDS: Array<Rebuild> = [
    {
        table: 'barcode',
        columns: [
            'code',
            'catalog_item_id',
            'suggestions',
            'scan_count',
            'last_scanned_at',
            'lookup_failed',
            'note',
            'proposal'
        ],
        definition: `"code" varchar PRIMARY KEY NOT NULL, "catalog_item_id" integer, "suggestions" text, "scan_count" integer NOT NULL DEFAULT (0), "last_scanned_at" datetime, "lookup_failed" text, "note" text NOT NULL DEFAULT (''), "proposal" text, CONSTRAINT "fk_barcode_catalog_item" FOREIGN KEY ("catalog_item_id") REFERENCES "catalog_item" ("id") ON DELETE SET NULL`,
        index: 'CREATE INDEX "idx_barcode_catalog_item" ON "barcode" ("catalog_item_id")'
    },
    {
        table: 'list_entry',
        columns: ['id', 'catalog_item_id', 'note', 'state', 'quantity', 'updated_at'],
        definition: `"id" varchar PRIMARY KEY NOT NULL, "catalog_item_id" integer NOT NULL, "note" text NOT NULL DEFAULT (''), "state" varchar NOT NULL, "quantity" integer NOT NULL DEFAULT (0), "updated_at" datetime NOT NULL, CONSTRAINT "uq_list_entry_variant" UNIQUE ("catalog_item_id", "note"), CONSTRAINT "fk_list_entry_catalog_item" FOREIGN KEY ("catalog_item_id") REFERENCES "catalog_item" ("id") ON DELETE CASCADE`
    },
    {
        table: 'recipe_ingredient',
        columns: ['id', 'recipe_id', 'catalog_item_id', 'quantity', 'note', 'position', 'text'],
        definition: `"id" integer PRIMARY KEY AUTOINCREMENT NOT NULL, "recipe_id" integer NOT NULL, "catalog_item_id" integer NOT NULL, "quantity" integer NOT NULL DEFAULT (1), "note" text NOT NULL DEFAULT (''), "position" integer NOT NULL, "text" text NOT NULL DEFAULT (''), CONSTRAINT "uq_recipe_ingredient_variant" UNIQUE ("recipe_id", "catalog_item_id", "note"), CONSTRAINT "fk_recipe_ingredient_recipe" FOREIGN KEY ("recipe_id") REFERENCES "recipe" ("id") ON DELETE CASCADE, CONSTRAINT "fk_recipe_ingredient_catalog_item" FOREIGN KEY ("catalog_item_id") REFERENCES "catalog_item" ("id") ON DELETE RESTRICT`,
        index: 'CREATE INDEX "idx_recipe_ingredient_catalog_item" ON "recipe_ingredient" ("catalog_item_id")'
    }
];

export class ForeignKeyNames1765370000000 implements MigrationInterface {
    public name = 'ForeignKeyNames1765370000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        for (const rebuild of REBUILDS) {
            await this.rebuild(queryRunner, rebuild);
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await this.up(queryRunner);
    }

    private async rebuild(queryRunner: QueryRunner, { table, columns, definition, index }: Rebuild): Promise<void> {
        const list = columns.map((column) => `"${column}"`).join(', ');
        await queryRunner.query(`CREATE TABLE "${table}_new" (${definition})`);
        await queryRunner.query(`INSERT INTO "${table}_new" (${list}) SELECT ${list} FROM "${table}"`);
        await queryRunner.query(`DROP TABLE "${table}"`);
        await queryRunner.query(`ALTER TABLE "${table}_new" RENAME TO "${table}"`);
        if (index) {
            await queryRunner.query(index);
        }
    }
}
