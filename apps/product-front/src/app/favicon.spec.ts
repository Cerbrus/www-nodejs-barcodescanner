import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const SOURCE = join(process.cwd(), 'apps', 'product-front', 'src');
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

describe('favicon.ico', () => {
    const favicon = readFileSync(join(SOURCE, 'favicon.ico'));

    it('holds only the app icon, never a stock image', () => {
        const count = favicon.readUInt16LE(4);

        expect(count).toBeGreaterThan(0);
        for (let index = 0; index < count; index++) {
            const entry = 6 + index * 16;
            const size = favicon.readUInt32LE(entry + 8);
            const offset = favicon.readUInt32LE(entry + 12);
            const image = favicon.subarray(offset, offset + size);
            const own = readFileSync(join(SOURCE, 'assets', 'icons', `icon-${favicon[entry] || 256}.png`));

            expect(image.subarray(0, 4).equals(PNG_SIGNATURE)).toBe(true);
            expect(image.equals(own)).toBe(true);
        }
    });
});
