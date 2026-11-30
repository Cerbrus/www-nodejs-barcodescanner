import assert from 'node:assert/strict';
import { LookupAddress } from 'node:dns';
import { describe, it } from 'node:test';

import { Resolver, isClosedAddress, openLookup, pictureAddress } from './picture-source';

describe('the address of a picture', () => {
    it('takes an https address and nothing else', () => {
        assert.equal(pictureAddress(' https://static.example.com/a/b.jpg '), 'https://static.example.com/a/b.jpg');
        assert.equal(pictureAddress('http://static.example.com/b.jpg'), '');
        assert.equal(pictureAddress('file:///etc/passwd'), '');
        assert.equal(pictureAddress('data:image/png;base64,AAAA'), '');
        assert.equal(pictureAddress('https://user:secret@example.com/b.jpg'), '');
        assert.equal(pictureAddress('b.jpg'), '');
        assert.equal(pictureAddress(''), '');
        assert.equal(pictureAddress(undefined), '');
        assert.equal(pictureAddress(`https://example.com/${'a'.repeat(2000)}`), '');
    });

    it('refuses an address inside the home network or on the machine itself', () => {
        for (const address of [
            '127.0.0.1',
            '10.1.2.3',
            '172.16.0.1',
            '172.31.255.255',
            '192.168.0.10',
            '169.254.169.254',
            '100.64.0.1',
            '0.0.0.0',
            '::1',
            '::',
            'fe80::1',
            'fd12:3456::1',
            '::ffff:192.168.0.1',
            '64:ff9b:1::c0a8:1',
            '2002:c0a8:0001::1',
            'not an address'
        ]) {
            assert.equal(isClosedAddress(address), true, address);
        }
        for (const address of ['8.8.8.8', '172.32.0.1', '104.16.1.1', '2a00:1450:400e::200e', '::ffff:8.8.8.8']) {
            assert.equal(isClosedAddress(address), false, address);
        }
    });
});

describe('looking up the host of a picture', () => {
    const answering = (...answers: Array<Array<string>>): Resolver => {
        let call = 0;

        return (_, __, callback) =>
            callback(
                null,
                (answers[call++] ?? []).map((address): LookupAddress => ({
                    address,
                    family: address.includes(':') ? 6 : 4
                }))
            );
    };
    const look = (
        resolve: Resolver,
        all: boolean
    ): Promise<{ error: Error | null; address: unknown; family?: number }> =>
        new Promise((settle) =>
            openLookup(resolve)('pictures.example.com', { all }, (error, address, family) =>
                settle({ error, address, family })
            )
        );

    it('connects to the very address it checked', async () => {
        const resolve = answering(['93.184.215.14'], ['192.168.0.10']);

        assert.deepEqual(await look(resolve, false), { error: null, address: '93.184.215.14', family: 4 });
        assert.match(String((await look(resolve, false)).error), /may be fetched/);
    });

    it('refuses a host when any of its addresses is closed, and hands all addresses on when asked', async () => {
        assert.match(String((await look(answering(['93.184.215.14', '127.0.0.1']), true)).error), /may be fetched/);
        assert.match(String((await look(answering([]), true)).error), /may be fetched/);
        assert.deepEqual((await look(answering(['93.184.215.14', '2606:2800:21f:cb07::1']), true)).address, [
            { address: '93.184.215.14', family: 4 },
            { address: '2606:2800:21f:cb07::1', family: 6 }
        ]);
    });
});
