import 'reflect-metadata';

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';

import { AppEvents, CARD_FORMATS, CARD_SHOPS, MAX_CARD_CODE_LENGTH, MembershipCardInput } from '@barcodescanner/shared';

import { MembershipCardEntity } from '../../data/entities';
import { EventsService } from './events.service';
import { MembershipCardService } from './membership-card.service';

const OWNER = 'owner@example.com';
const GUEST = 'guest@example.com';
const bonus: MembershipCardInput = {
    shop: 'ah',
    name: ' van  thuis ',
    format: 'ean13',
    code: '2620 0000 00008',
    details: ' tot **2027** '
};

describe('the membership card service', () => {
    let rows: Array<MembershipCardEntity>;
    let emitted: Array<AppEvents['membership_card']>;
    let service: MembershipCardService;

    beforeEach(() => {
        rows = [];
        emitted = [];
        const cards = {
            find: ({ where }: { where: { account: string } }): Promise<Array<MembershipCardEntity>> =>
                Promise.resolve(rows.filter((row) => row.account === where.account)),
            findOneBy: ({ id, account }: { id: number; account: string }): Promise<MembershipCardEntity | null> =>
                Promise.resolve(rows.find((row) => row.id === id && row.account === account) ?? null),
            create: (row: MembershipCardEntity): MembershipCardEntity => row,
            save: (row: MembershipCardEntity): Promise<MembershipCardEntity> => {
                const saved = { ...row, id: row.id ?? rows.length + 1 };
                rows = [...rows.filter((other) => other.id !== saved.id), saved];

                return Promise.resolve(saved);
            },
            remove: (row: MembershipCardEntity): Promise<MembershipCardEntity> => {
                rows = rows.filter((other) => other.id !== row.id);

                return Promise.resolve(row);
            }
        };
        const events = { emit: (_: string, data: AppEvents['membership_card']): number => emitted.push(data) };
        service = new MembershipCardService(
            cards as unknown as Repository<MembershipCardEntity>,
            events as unknown as EventsService
        );
    });

    it('saves a card cleaned, for its account, and tells open pages', async () => {
        const card = await service.create(OWNER, bonus);

        assert.deepEqual(
            [card.account, card.shop, card.name, card.format, card.code, card.details],
            [OWNER, 'ah', 'van thuis', 'ean13', '2620000000008', 'tot **2027**']
        );
        assert.ok(card.createdAt instanceof Date);
        assert.deepEqual(emitted, [{ cardId: card.id }]);
        assert.deepEqual(await service.getAll(GUEST), []);
        assert.equal((await service.getAll(OWNER)).length, 1);
    });

    it('takes every shop and kind of code of the set, and refuses a card that does not hold up', async () => {
        for (const shop of CARD_SHOPS) {
            await service.create(OWNER, { shop, name: 'pas', format: 'qr', code: 'x', details: '' });
        }
        for (const format of CARD_FORMATS) {
            await assert.rejects(service.create(OWNER, { ...bonus, format, code: '' }), BadRequestException);
        }

        await assert.rejects(service.create(OWNER, { ...bonus, shop: 'other', name: ' ' }), BadRequestException);
        await assert.rejects(
            service.create(OWNER, { ...bonus, format: 'qr', code: 'x'.repeat(MAX_CARD_CODE_LENGTH + 1) }),
            BadRequestException
        );
        assert.equal(rows.length, CARD_SHOPS.length);
    });

    it('lists the favourites first, each group by its title in Dutch order, the oldest first on a tie', async () => {
        const card = (shop: MembershipCardInput['shop'], name = '', favourite = false): MembershipCardInput => ({
            ...bonus,
            shop,
            name,
            format: 'qr',
            code: 'X-1',
            details: '',
            favourite
        });
        for (const input of [
            card('lidl'),
            card('ah'),
            card('other', 'bibliotheek'),
            card('airmiles'),
            card('ah', 'Werk', true),
            card('other', 'Écoles'),
            card('other', 'Bibliotheek'),
            card('hema', '', true)
        ]) {
            await service.create(OWNER, input);
        }

        assert.deepEqual(
            (await service.getAll(OWNER)).map((row) => [row.id, row.shop, row.name]),
            [
                [5, 'ah', 'Werk'],
                [8, 'hema', ''],
                [4, 'airmiles', ''],
                [2, 'ah', ''],
                [3, 'other', 'bibliotheek'],
                [7, 'other', 'Bibliotheek'],
                [6, 'other', 'Écoles'],
                [1, 'lidl', '']
            ]
        );
    });

    it('keeps a favourite when a change leaves it out', async () => {
        const card = await service.create(OWNER, { ...bonus, favourite: true });

        const changed = await service.update(OWNER, card.id, { ...bonus, name: 'werk' });
        assert.deepEqual([changed.name, changed.favourite], ['werk', true]);

        const unmarked = await service.update(OWNER, card.id, { ...bonus, favourite: false });
        assert.equal(unmarked.favourite, false);
    });

    it('changes and deletes only a card of the account that asks', async () => {
        const card = await service.create(OWNER, bonus);
        const lidl: MembershipCardInput = { shop: 'lidl', name: '', format: 'qr', code: 'LIDL-1', details: '' };

        await assert.rejects(service.update(GUEST, card.id, lidl), NotFoundException);
        await assert.rejects(service.delete(GUEST, card.id), NotFoundException);

        const changed = await service.update(OWNER, card.id, lidl);
        assert.deepEqual([changed.id, changed.account, changed.shop, changed.code], [card.id, OWNER, 'lidl', 'LIDL-1']);

        await service.delete(OWNER, card.id);
        assert.deepEqual(rows, []);
        assert.deepEqual(emitted, [{ cardId: card.id }, { cardId: card.id }, { cardId: card.id, deleted: true }]);
    });
});
