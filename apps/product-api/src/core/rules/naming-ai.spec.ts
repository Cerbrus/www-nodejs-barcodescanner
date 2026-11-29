import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { NAMING_SCHEMA, NamingChoices, namingPrompt, readNaming } from './naming-ai';

const CHOICES: NamingChoices = {
    products: [
        { id: 1, name: 'Melk', sectionId: 'zuivel' },
        { id: 2, name: 'Toiletpapier', sectionId: 'huishouden' }
    ],
    sections: [
        { id: 'zuivel', name: 'Zuivel' },
        { id: 'huishouden', name: 'Huishouden' }
    ],
    icons: ['milk', 'toilet-paper']
};
const answer = (fields: object): object => ({
    productId: 0,
    newName: '',
    note: '',
    sectionId: '',
    icon: '',
    ...fields
});

describe('naming by the AI service', () => {
    it('asks with the shops, every product with its section, the sections and the icons, and nothing else', () => {
        const prompt = namingPrompt(
            [
                {
                    connectorId: 'ah',
                    title: 'Page Toiletpapier 3-laags',
                    brand: 'Page',
                    category: 'Huishouden',
                    imageUrl: 'https://example.com/page.png'
                },
                { connectorId: 'off', title: 'Toilet paper' }
            ],
            CHOICES
        );

        assert.match(prompt, /<shops>\nPage Toiletpapier 3-laags\tPage\tHuishouden\nToilet paper\t\t\n<\/shops>/);
        assert.match(prompt, /PRODUCTS \(id, name, section\)\n1\tMelk\tzuivel\n2\tToiletpapier\thuishouden\n/);
        assert.match(prompt, /SECTIONS \(id, name\)\nzuivel\tZuivel\nhuishouden\tHuishouden\n/);
        assert.match(prompt, /ICONS\nmilk, toilet-paper$/);
        assert.doesNotMatch(prompt, /example\.com/);
        assert.deepEqual(NAMING_SCHEMA.required, ['newName', 'productId', 'note', 'sectionId', 'icon']);
    });

    it('takes an existing product with its variant, whatever name it gives besides', () => {
        assert.deepEqual(readNaming(answer({ productId: 2, newName: 'Wc-papier', note: ' 3-laags ' }), CHOICES), {
            catalogItemId: 2,
            name: 'Toiletpapier',
            note: '3-laags'
        });
    });

    it('makes a new name that equals a product that product, in any case', () => {
        assert.deepEqual(readNaming(answer({ newName: ' melk ', note: 'Halfvol', sectionId: 'zuivel' }), CHOICES), {
            catalogItemId: 1,
            name: 'Melk',
            note: 'Halfvol'
        });
    });

    it('proposes a new product with its section and icon, and drops a section or icon the app has not', () => {
        assert.deepEqual(
            readNaming(answer({ newName: 'karnemelk', note: '', sectionId: 'zuivel', icon: 'milk' }), CHOICES),
            { name: 'Karnemelk', note: '', sectionId: 'zuivel', icon: 'milk' }
        );
        assert.deepEqual(readNaming(answer({ newName: 'Karnemelk', sectionId: 'melkboer', icon: 'koe' }), CHOICES), {
            name: 'Karnemelk',
            note: ''
        });
    });

    it('holds nothing up that names no product: an unknown id, a draft left out, an empty name or no answer', () => {
        assert.equal(readNaming(answer({ productId: 99 }), CHOICES), undefined);
        assert.equal(readNaming(answer({ newName: '   ', note: 'Halfvol' }), CHOICES), undefined);
        assert.equal(readNaming(answer({ productId: '1' }), CHOICES), undefined);
        assert.equal(readNaming(undefined, CHOICES), undefined);
        assert.equal(readNaming('Melk', CHOICES), undefined);
    });

    it('cuts a long name and note to what the app keeps', () => {
        const proposal = readNaming(answer({ newName: 'a'.repeat(100), note: 'b'.repeat(300) }), CHOICES);

        assert.deepEqual([proposal?.name.length, proposal?.note.length], [80, 200]);
    });
});
