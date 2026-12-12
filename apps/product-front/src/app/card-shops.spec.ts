import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { CARD_SHOPS } from '@barcodescanner/shared';

import { CARD_SHOPS_BY_GROUP, CARD_SHOP_BRANDS, cardTitle } from './card-shops';

const SOURCE_FOLDER = join(process.cwd(), 'apps/product-front/src');
const HEX_COLOUR = /^#[0-9a-f]{6}$/;
const RUNS_CODE = /<script|javascript:|\son[a-z]+=|<foreignObject/i;

describe('the shops of a membership card', () => {
    const branded = CARD_SHOPS.filter((shop) => shop !== 'other');

    it('gives every shop but "other" a name and a colour of its own', () => {
        expect(branded.filter((shop) => !CARD_SHOP_BRANDS[shop].name)).toEqual([]);
        expect(branded.filter((shop) => !HEX_COLOUR.test(CARD_SHOP_BRANDS[shop].colour ?? ''))).toEqual([]);
        expect(CARD_SHOP_BRANDS.other.name).toBeUndefined();
        expect(CARD_SHOP_BRANDS.other.colour).toBeUndefined();
    });

    it('names only logos that are in the assets, and the assets hold no logo that no shop uses', () => {
        const named = CARD_SHOPS.flatMap((shop) => CARD_SHOP_BRANDS[shop].logo ?? []);

        expect(named.filter((logo) => !existsSync(join(SOURCE_FOLDER, logo)))).toEqual([]);
        expect(readdirSync(join(SOURCE_FOLDER, 'assets/shops')).sort()).toEqual(
            named.map((logo) => logo.replace('assets/shops/', '')).sort()
        );
    });

    it('holds logos that are pictures only, without scripts', () => {
        const logos = CARD_SHOPS.flatMap((shop) => CARD_SHOP_BRANDS[shop].logo ?? []);

        expect(logos.filter((logo) => RUNS_CODE.test(readFileSync(join(SOURCE_FOLDER, logo), 'utf-8')))).toEqual([]);
    });

    it('puts every shop in one group of the form, "other" last', () => {
        const grouped = CARD_SHOPS_BY_GROUP.flatMap(({ shops }) => shops);

        expect([...grouped].sort()).toEqual([...CARD_SHOPS].sort());
        expect(grouped.at(-1)).toBe('other');
    });

    it('titles a card by its shop and its own name', () => {
        expect(cardTitle({ shop: 'ah', name: '' })).toBe('Albert Heijn');
        expect(cardTitle({ shop: 'hm', name: 'thuis' })).toBe('H&M · thuis');
        expect(cardTitle({ shop: 'other', name: 'Bibliotheek' })).toBe('Bibliotheek');
    });
});
