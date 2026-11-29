import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { cleanNote } from './list';

describe('the note of a list entry', () => {
    it('loses the spaces around it and keeps the rest as typed', () => {
        assert.equal(cleanNote('  halfvol '), 'halfvol');
        assert.equal(cleanNote('rood  of geel'), 'rood  of geel');
    });

    it('is empty when there is none', () => {
        assert.equal(cleanNote(undefined), '');
        assert.equal(cleanNote(null), '');
        assert.equal(cleanNote(' \t '), '');
    });
});
