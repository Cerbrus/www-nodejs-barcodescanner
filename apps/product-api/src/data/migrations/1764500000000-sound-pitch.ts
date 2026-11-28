import { MigrationInterface, QueryRunner } from 'typeorm';

interface Block {
    kind: string;
    ms: number;
    rate?: number;
    hz?: number;
    toHz?: number;
}

interface SoundRow {
    id: string;
    blocks: string;
}

const E6 = 1319;
const G6 = 1568;
const A6 = 1760;
const C7 = 2093;
const E7 = 2637;
const G7 = 3136;

const beep = (hz: number, ms: number): Block => ({ kind: 'beep', ms, hz });
const pause = (ms: number): Block => ({ kind: 'pause', ms });
const slide = (hz: number, toHz: number, ms: number): Block => ({ kind: 'slide', ms, hz, toHz });

const STARTERS: Array<[string, Array<Block>]> = [
    ['chirp', [slide(G6, C7, 90)]],
    ['chirpTwice', [slide(G6, C7, 70), pause(60), slide(G6, C7, 70)]],
    ['question', [beep(C7, 150), pause(50), slide(C7, G7, 250)]],
    ['tune', [beep(G6, 100), beep(C7, 100), beep(E7, 100), beep(G7, 200)]],
    ['tuneDown', [beep(G6, 100), beep(C7, 100), beep(E7, 100), slide(E7, A6, 250)]],
    ['fall', [slide(C7, G6, 350)]],
    ['siren', [slide(C7, E6, 150), pause(50), slide(C7, E6, 150)]],
    ['fanfare', [beep(G6, 70), beep(C7, 70), beep(E7, 70), beep(G7, 250)]]
];

const PITCHED = ['beep', 'trill'];
const placeholders = STARTERS.map(() => '?').join(', ');
const starterIds = STARTERS.map(([id]) => id);

async function rewrite(queryRunner: QueryRunner, change: (blocks: Array<Block>) => Array<Block>): Promise<void> {
    const sounds = (await queryRunner.query('SELECT "id", "blocks" FROM "sound"')) as Array<SoundRow>;
    for (const sound of sounds) {
        const blocks = JSON.stringify(change(JSON.parse(sound.blocks) as Array<Block>));
        if (blocks !== sound.blocks) {
            await queryRunner.query('UPDATE "sound" SET "blocks" = ? WHERE "id" = ?', [blocks, sound.id]);
        }
    }
}

export class SoundPitch1764500000000 implements MigrationInterface {
    public name = 'SoundPitch1764500000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await rewrite(queryRunner, (blocks) =>
            blocks.map((block) => (PITCHED.includes(block.kind) && !block.hz ? { ...block, hz: C7 } : block))
        );
        const start = Date.parse('2026-11-28T00:00:00.000Z');
        for (const [index, [id, blocks]] of STARTERS.entries()) {
            await queryRunner.query(
                'INSERT OR IGNORE INTO "sound" ("id", "name", "blocks", "created_at") VALUES (?, NULL, ?, ?)',
                [
                    id,
                    JSON.stringify(blocks),
                    new Date(start + index * 1000).toISOString().replace('T', ' ').replace('Z', '')
                ]
            );
        }
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DELETE FROM "feedback_setting" WHERE "sound_id" IN (${placeholders})`, starterIds);
        await queryRunner.query(`DELETE FROM "sound" WHERE "id" IN (${placeholders})`, starterIds);
        await rewrite(queryRunner, (blocks) =>
            blocks.map(({ kind, ms, rate }) => {
                const plain = kind === 'slide' ? 'beep' : kind;

                return rate === undefined ? { kind: plain, ms } : { kind: plain, ms, rate };
            })
        );
    }
}
