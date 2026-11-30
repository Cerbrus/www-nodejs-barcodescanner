import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';

import { LogBuffer } from './log.service';

const folder = mkdtempSync(join(tmpdir(), 'barcodescanner-log-'));
const row = (message: string): string =>
    `${JSON.stringify({ time: '2026-11-30T10:00:00.000Z', source: 'app', level: 'info', message })}\n`;

describe('the log file', () => {
    after(() => rmSync(folder, { recursive: true, force: true }));

    it('brings back the last 500 lines of app.log.1 and app.log after a restart', () => {
        const file = join(folder, 'restore', 'app.log');
        new LogBuffer().open(file);
        writeFileSync(`${file}.1`, Array.from({ length: 300 }, (_, index) => row(`old ${index}`)).join(''));
        writeFileSync(file, Array.from({ length: 300 }, (_, index) => row(`new ${index}`)).join(''));

        const restored = new LogBuffer();
        restored.open(file);
        const lines = restored.latest(1000);

        assert.equal(lines.length, 500);
        assert.equal(lines[0].message, 'old 100');
        assert.equal(lines.at(-1)?.message, 'new 299');
        assert.deepEqual(
            lines.slice(0, 2).map(({ id }) => id),
            [1, 2]
        );
    });

    it('skips a line it cannot read, and keeps writing the file after it', () => {
        const file = join(folder, 'broken', 'app.log');
        new LogBuffer().open(file);
        writeFileSync(file, `${row('before')}{"time":"2026-11-30T10:00:00.0\n${row('after')}`);

        const buffer = new LogBuffer();
        buffer.open(file);
        buffer.add('app', 'warning', 'written after the restart');

        assert.deepEqual(
            buffer.latest(10).map(({ message }) => message),
            ['before', 'after', 'written after the restart']
        );
        assert.match(readFileSync(file, 'utf-8'), /written after the restart/);
    });

    it('moves a full file to .1, .2 and .3 and drops the oldest', () => {
        const file = join(folder, 'rotate', 'app.log');
        const buffer = new LogBuffer();
        buffer.open(file);
        writeFileSync(`${file}.3`, row('oldest'));
        const long = 'x'.repeat(1000);

        for (let index = 0; index < 1100; index++) {
            buffer.add('app', 'info', `${index} ${long}`);
        }

        for (const name of [file, `${file}.1`, `${file}.2`, `${file}.3`]) {
            assert.ok(existsSync(name), name);
            assert.ok(statSync(name).size <= 256 * 1024, name);
        }
        assert.equal(existsSync(`${file}.4`), false);
        assert.doesNotMatch(readFileSync(`${file}.3`, 'utf-8'), /oldest/);
        assert.match(readFileSync(file, 'utf-8'), /1099 x/);
    });
});
