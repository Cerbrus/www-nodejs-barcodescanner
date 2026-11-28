import { MigrationInterface, QueryRunner } from 'typeorm';

const beep = (hz: number, ms: number): object => ({ kind: 'beep', ms, hz });
const pause = (ms: number): object => ({ kind: 'pause', ms });

const tune = (low: number, mid: number, high: number, top: number): Array<object> => [
    beep(top, 200),
    pause(200),
    beep(low, 100),
    pause(100),
    beep(low, 100),
    pause(100),
    beep(mid, 200),
    pause(200),
    beep(low, 200),
    pause(600),
    beep(high, 200),
    pause(200),
    beep(top, 400)
];

const IN_C = JSON.stringify(tune(1568, 1760, 1976, 2093));
const IN_E = JSON.stringify(tune(1976, 2217, 2489, 2637));

export class ShaveHigher1764900000000 implements MigrationInterface {
    public name = 'ShaveHigher1764900000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`UPDATE "sound" SET "blocks" = ? WHERE "id" = 'shaveAndAHaircut' AND "blocks" = ?`, [
            IN_E,
            IN_C
        ]);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`UPDATE "sound" SET "blocks" = ? WHERE "id" = 'shaveAndAHaircut' AND "blocks" = ?`, [
            IN_C,
            IN_E
        ]);
    }
}
