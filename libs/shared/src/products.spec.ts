import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { MAX_EMOJI_LENGTH, cleanProductName, productNameKey } from './products';

describe('the name of a product', () => {
    it('loses the spaces around it and keeps one space between words', () => {
        assert.equal(cleanProductName('  Melk '), 'Melk');
        assert.equal(cleanProductName('Melk \t halfvol\n'), 'Melk halfvol');
        assert.equal(cleanProductName('Crème fraîche'), 'Crème fraîche');
        assert.equal(cleanProductName('   '), '');
    });

    it('has one key for every way of writing it', () => {
        const key = productNameKey('Crème fraîche');

        assert.equal(key, 'creme fraiche');
        assert.equal(productNameKey(' creme  FRAICHE '), key);
        assert.equal(productNameKey('Crème fraiche'), key);
        assert.equal(productNameKey('Crème fraîche'.normalize('NFC')), key);
    });

    it('keeps different products apart', () => {
        assert.notEqual(productNameKey('Melk'), productNameKey('Melkchocolade'));
        assert.notEqual(productNameKey('Melk halfvol'), productNameKey('Melkhalfvol'));
    });

    it('takes an emoji made of several characters', () => {
        assert.ok('👨‍👩‍👧‍👦'.length <= MAX_EMOJI_LENGTH);
    });
});
