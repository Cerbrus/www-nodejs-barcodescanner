import 'reflect-metadata';

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';

import { AHConnector } from './ah.connector';

const TOKEN_LIFETIME_SECONDS = 3600;
const TOKEN_MARGIN_MILLISECONDS = 60000;
const PRODUCT = {
    title: 'AH Halfvolle melk',
    brand: 'AH',
    mainCategory: 'Zuivel, eieren',
    images: [{ url: 'https://static.ah.nl/melk.jpg' }]
};

interface Shop {
    tokens: Array<string>;
    products: Array<{ address: string; token: string }>;
}

const openShop = (answer: (token: string) => Response = () => Response.json(PRODUCT)): Shop => {
    const shop: Shop = { tokens: [], products: [] };
    mock.method(globalThis, 'fetch', async (address: string, init: RequestInit) => {
        if (address.includes('/auth/token/')) {
            const token = `token-${shop.tokens.length + 1}`;
            shop.tokens.push(token);

            return Response.json({ access_token: token, expires_in: TOKEN_LIFETIME_SECONDS });
        }
        const token = new Headers(init.headers).get('authorization')?.replace('Bearer ', '') ?? '';
        shop.products.push({ address, token });

        return answer(token);
    });

    return shop;
};

describe('the Albert Heijn connector', () => {
    let connector: AHConnector;

    beforeEach(() => {
        connector = new AHConnector();
        mock.timers.enable({ apis: ['Date'], now: 0 });
    });

    afterEach(() => {
        mock.timers.reset();
        mock.restoreAll();
    });

    it('reads the title, brand, category and first picture of a product', async () => {
        const shop = openShop();

        assert.deepEqual(await connector.lookup('8710400335481'), {
            connectorId: 'ah',
            title: 'AH Halfvolle melk',
            brand: 'AH',
            category: 'Zuivel, eieren',
            imageUrl: 'https://static.ah.nl/melk.jpg'
        });
        assert.equal(
            shop.products[0].address,
            'https://api.ah.nl/mobile-services/product/search/v1/gtin/8710400335481'
        );
    });

    it('asks for one token for two lookups at the same time and keeps it until it nearly expires', async () => {
        const shop = openShop();

        await Promise.all([connector.lookup('8710400335481'), connector.lookup('8710400000001')]);
        mock.timers.tick(TOKEN_LIFETIME_SECONDS * 1000 - TOKEN_MARGIN_MILLISECONDS - 1);
        await connector.lookup('8710400000002');
        assert.deepEqual(shop.tokens, ['token-1']);

        mock.timers.tick(1);
        await connector.lookup('8710400000003');
        assert.deepEqual(shop.tokens, ['token-1', 'token-2']);
        assert.deepEqual(
            shop.products.map(({ token }) => token),
            ['token-1', 'token-1', 'token-1', 'token-2']
        );
    });

    it('gives nothing for an unknown product or an answer without a title, and fails on another answer', async () => {
        openShop(() => new Response('', { status: 404 }));
        assert.equal(await connector.lookup('8710400335481'), undefined);

        mock.restoreAll();
        openShop(() => Response.json({ brand: 'AH' }));
        assert.equal(await connector.lookup('8710400335481'), undefined);

        mock.restoreAll();
        openShop(() => new Response('', { status: 500 }));
        await assert.rejects(connector.lookup('8710400335481'), /Albert Heijn answered 500/);
    });

    it('drops a token the shop refuses and tries once more with a new one', async () => {
        const shop = openShop((token) =>
            token === 'token-1' ? new Response('', { status: 401 }) : Response.json(PRODUCT)
        );

        assert.equal((await connector.lookup('8710400335481'))?.title, 'AH Halfvolle melk');
        assert.deepEqual(shop.tokens, ['token-1', 'token-2']);
        assert.equal((await connector.lookup('8710400000001'))?.title, 'AH Halfvolle melk');
        assert.deepEqual(shop.tokens, ['token-1', 'token-2']);
    });

    it('fails when the shop refuses the new token too, and asks for a fresh one on the next lookup', async () => {
        const shop = openShop(() => new Response('', { status: 401 }));

        await assert.rejects(connector.lookup('8710400335481'), /Albert Heijn answered 401/);
        assert.deepEqual(shop.tokens, ['token-1', 'token-2']);
        await assert.rejects(connector.lookup('8710400335481'), /Albert Heijn answered 401/);
        assert.deepEqual(shop.tokens, ['token-1', 'token-2', 'token-3']);
    });

    it('fails when no token can be had', async () => {
        mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }));

        await assert.rejects(connector.lookup('8710400335481'), /token request answered 503/);
    });
});
