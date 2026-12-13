import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CARD_SHOPS, CARD_SHOP_NAMES } from './card-shops';
import {
    CARD_FORMATS,
    MAX_CARD_CODE_LENGTH,
    MAX_CARD_DETAILS_LENGTH,
    MAX_CARD_NAME_LENGTH,
    MAX_CODE128_LENGTH,
    MembershipCardInput,
    cardCodeFits,
    cardProblem,
    cardTitle,
    cleanCard,
    cleanCardCode,
    eanCheckDigit
} from './membership-cards';

const card = (change: Partial<MembershipCardInput> = {}): MembershipCardInput => ({
    shop: 'ah',
    name: '',
    format: 'ean13',
    code: '2620000000008',
    details: '',
    ...change
});

describe('the check digit of an EAN code', () => {
    it('is the one printed on a package', () => {
        assert.equal(eanCheckDigit('871040033548'), 1);
        assert.equal(eanCheckDigit('8710400'), 4);
        assert.equal(eanCheckDigit('262000000000'), 8);
    });
});

describe('the code of a membership card', () => {
    it('is an EAN code of the right length with its check digit', () => {
        assert.equal(cardCodeFits('ean13', '8710400335481'), true);
        assert.equal(cardCodeFits('ean13', '8710400335482'), false);
        assert.equal(cardCodeFits('ean13', '87104003'), false);
        assert.equal(cardCodeFits('ean13', '871040033548a'), false);
        assert.equal(cardCodeFits('ean8', '87104004'), true);
        assert.equal(cardCodeFits('ean8', '87104003'), false);
    });

    it('is plain text of limited length for Code 128', () => {
        assert.equal(cardCodeFits('code128', 'AB-1234 56'), true);
        assert.equal(cardCodeFits('code128', ''), false);
        assert.equal(cardCodeFits('code128', 'café'), false);
        assert.equal(cardCodeFits('code128', '1'.repeat(MAX_CODE128_LENGTH)), true);
        assert.equal(cardCodeFits('code128', '1'.repeat(MAX_CODE128_LENGTH + 1)), false);
    });

    it('is any text of limited length for a QR code', () => {
        assert.equal(cardCodeFits('qr', 'https://example.com/kaart?é=1'), true);
        assert.equal(cardCodeFits('qr', ''), false);
        assert.equal(cardCodeFits('qr', 'x'.repeat(MAX_CARD_CODE_LENGTH + 1)), false);
    });
});

describe('the title of a membership card', () => {
    it('names every shop but "other"', () => {
        assert.deepEqual(
            CARD_SHOPS.filter((shop) => !CARD_SHOP_NAMES[shop]),
            ['other']
        );
    });

    it('is its shop and its own name, or its own name for another shop', () => {
        assert.equal(cardTitle({ shop: 'ah', name: '' }), 'Albert Heijn');
        assert.equal(cardTitle({ shop: 'hm', name: 'thuis' }), 'H&M · thuis');
        assert.equal(cardTitle({ shop: 'other', name: 'Bibliotheek' }), 'Bibliotheek');
    });
});

describe('the shops and kinds of code', () => {
    it('name each shop once, with "other" last for a shop that is not in the set', () => {
        assert.equal(new Set(CARD_SHOPS).size, CARD_SHOPS.length);
        assert.equal(CARD_SHOPS.at(-1), 'other');
        assert.deepEqual(
            ['ah', 'jumbo', 'lidl', 'action'].filter((shop) => !(CARD_SHOPS as ReadonlyArray<string>).includes(shop)),
            []
        );
    });

    it('are barcodes and the QR code', () => {
        assert.deepEqual([...CARD_FORMATS], ['ean13', 'ean8', 'code128', 'qr']);
    });

    it('lose the spaces of a printed number, and only the outer ones of other text', () => {
        assert.equal(cleanCardCode('ean8', ' 8710 4004 '), '87104004');
        assert.equal(cleanCardCode('code128', '0706 4087 1102 0'), '0706408711020');
        assert.equal(cleanCardCode('code128', ' AB 12 '), 'AB 12');
    });
});

describe('a membership card', () => {
    it('is saved with a tidy name and a code without the spaces a printed number has', () => {
        assert.deepEqual(
            cleanCard(card({ name: '  van   thuis ', code: ' 2620 0000 00008 ', details: ' tot 2027\n ' })),
            {
                shop: 'ah',
                name: 'van thuis',
                format: 'ean13',
                code: '2620000000008',
                details: 'tot 2027'
            }
        );
        assert.equal(cleanCard(card({ format: 'qr', code: ' a b ' })).code, 'a b');
        assert.equal(cleanCard(card({ details: ` ${'x'.repeat(MAX_CARD_DETAILS_LENGTH)} ` })).details.length, 500);
    });

    it('needs a name only when its shop is not one of the known ones', () => {
        assert.equal(cardProblem(card()), undefined);
        assert.equal(cardProblem(card({ shop: 'other' })), 'name');
        assert.equal(cardProblem(card({ shop: 'other', name: 'Bibliotheek' })), undefined);
        assert.equal(cardProblem(card({ name: 'x'.repeat(MAX_CARD_NAME_LENGTH + 1) })), 'name');
    });

    it('is refused with a code that does not fit its format', () => {
        assert.equal(cardProblem(card({ code: '2620000000002' })), 'code');
        assert.equal(cardProblem(card({ code: '2620 0000 00008' })), undefined);
    });
});
