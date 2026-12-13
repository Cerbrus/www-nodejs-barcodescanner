import { MAX_CARD_CODE_LENGTH, MAX_CODE128_LENGTH } from '@barcodescanner/shared';

import { cardFormatOf } from './card-format';

describe('the kind of code of a typed code', () => {
    it('is an EAN code when the number has a right check digit, whatever the shop usually has', () => {
        expect(cardFormatOf('2620 0000 00008', 'code128')).toBe('ean13');
        expect(cardFormatOf('87104004', 'qr')).toBe('ean8');
    });

    it("is the shop's usual kind when the code fits it, such as the Makro number in Code 128", () => {
        expect(cardFormatOf('0706 4087 1102 0', 'code128')).toBe('code128');
        expect(cardFormatOf('AB-12', 'qr')).toBe('qr');
    });

    it('stays EAN for a number of EAN length whose check digit is wrong, so the typo shows', () => {
        expect(cardFormatOf('2620000000001', 'ean13')).toBe('ean13');
        expect(cardFormatOf('8710 4003', 'qr')).toBe('qr');
        expect(cardFormatOf('8710 4003', 'ean13')).toBe('ean8');
    });

    it('is otherwise the first kind the code fits: Code 128, then QR', () => {
        expect(cardFormatOf('AB-12', 'ean13')).toBe('code128');
        expect(cardFormatOf('café', 'ean13')).toBe('qr');
        expect(cardFormatOf('1'.repeat(MAX_CODE128_LENGTH + 1), 'code128')).toBe('qr');
    });

    it('is the kind that was read or saved while the code fits it', () => {
        expect(cardFormatOf('2620000000008', 'ean13', 'qr')).toBe('qr');
        expect(cardFormatOf('café', 'ean13', 'code128')).toBe('qr');
    });

    it("is the shop's usual kind for a code that fits no kind", () => {
        expect(cardFormatOf('  ', 'qr')).toBe('qr');
        expect(cardFormatOf('x'.repeat(MAX_CARD_CODE_LENGTH + 1), 'ean13')).toBe('ean13');
    });
});
