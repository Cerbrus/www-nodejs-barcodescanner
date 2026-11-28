import { MigrationInterface, QueryRunner } from 'typeorm';

const G6 = 1568;
const A6 = 1760;
const B6 = 1976;
const C7 = 2093;

const beep = (hz: number, ms: number): object => ({ kind: 'beep', ms, hz });
const pause = (ms: number): object => ({ kind: 'pause', ms });

const ID = 'shaveAndAHaircut';
const BLOCKS = [
    beep(C7, 200),
    pause(200),
    beep(G6, 100),
    pause(100),
    beep(G6, 100),
    pause(100),
    beep(A6, 200),
    pause(200),
    beep(G6, 200),
    pause(600),
    beep(B6, 200),
    pause(200),
    beep(C7, 400)
];

export class ShaveAndAHaircut1764700000000 implements MigrationInterface {
    public name = 'ShaveAndAHaircut1764700000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            'INSERT OR IGNORE INTO "sound" ("id", "name", "blocks", "created_at") VALUES (?, NULL, ?, ?)',
            [ID, JSON.stringify(BLOCKS), '2026-11-28 00:00:08.000']
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query('DELETE FROM "feedback_setting" WHERE "sound_id" = ?', [ID]);
        await queryRunner.query('DELETE FROM "sound" WHERE "id" = ?', [ID]);
    }
}
