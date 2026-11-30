import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { BARCODE_PATTERN, CAMERA_BARCODE_PATTERN } from './scan';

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

describe('a barcode read by the camera', () => {
    it('is 8 to 14 digits', () => {
        const accepted = ['87104003', '871040033548', '8710400335481', '12345678901234'];

        assert.deepEqual(
            accepted.filter((code) => !CAMERA_BARCODE_PATTERN.test(code)),
            []
        );
    });

    it('refuses the 6 and 7 digit codes that the camera mostly misreads', () => {
        const refused = ['123456', '1234567', '123456789012345', '87104003a', 'R1;Pasta;45', ''];

        assert.deepEqual(
            refused.filter((code) => CAMERA_BARCODE_PATTERN.test(code)),
            []
        );
    });
});
