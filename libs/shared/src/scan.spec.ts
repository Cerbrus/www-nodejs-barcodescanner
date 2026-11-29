import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BARCODE_PATTERN } from './scan';

describe('a barcode', () => {
    it('is 6 to 14 digits', () => {
        const accepted = ['123456', '87104003', '8710400335481', '12345678901234'];

        assert.deepEqual(
            accepted.filter((code) => !BARCODE_PATTERN.test(code)),
            []
        );
    });

    it('refuses what is shorter, longer or not only digits', () => {
        const refused = ['12345', '123456789012345', 'abc', '87104003a', ' 87104003', '8710 4003', 'R1;Pasta;45', ''];

        assert.deepEqual(
            refused.filter((code) => BARCODE_PATTERN.test(code)),
            []
        );
    });
});
