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

const C7 = 2093;
const OLD_BUZZ_RATE = 500;

async function rewriteBuzzes(queryRunner: QueryRunner, change: (block: Block) => Block): Promise<void> {
    const sounds = (await queryRunner.query('SELECT "id", "blocks" FROM "sound"')) as Array<SoundRow>;
    for (const sound of sounds) {
        const blocks = JSON.stringify(
            (JSON.parse(sound.blocks) as Array<Block>).map((block) => (block.kind === 'buzz' ? change(block) : block))
        );
        if (blocks !== sound.blocks) {
            await queryRunner.query('UPDATE "sound" SET "blocks" = ? WHERE "id" = ?', [blocks, sound.id]);
        }
    }
}

export class BuzzPitch1764600000000 implements MigrationInterface {
    public name = 'BuzzPitch1764600000000';

    public async up(queryRunner: QueryRunner): Promise<void> {
        await rewriteBuzzes(queryRunner, ({ kind, ms, hz }) => ({ kind, ms, hz: hz ?? C7 }));
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await rewriteBuzzes(queryRunner, ({ kind, ms }) => ({ kind, ms, rate: OLD_BUZZ_RATE }));
    }
}
