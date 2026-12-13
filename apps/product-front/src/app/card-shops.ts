import { CARD_SHOPS, CARD_SHOP_NAMES, CardFormat, CardShop } from '@barcodescanner/shared';

export const CARD_SHOP_GROUPS = ['groceries', 'care', 'diy', 'pets', 'fashion', 'other'] as const;
export type CardShopGroup = (typeof CARD_SHOP_GROUPS)[number];

export interface CardShopBrand {
    name?: string;
    logo?: string;
    colour?: string;
    format: CardFormat;
    group: CardShopGroup;
}

const logo = (shop: CardShop, type = 'svg'): string => `assets/shops/${shop}.${type}`;

const BRANDS: Record<CardShop, Omit<CardShopBrand, 'name'>> = {
    ah: { logo: logo('ah'), colour: '#00ade6', format: 'ean13', group: 'groceries' },
    jumbo: { logo: logo('jumbo'), colour: '#fcbf00', format: 'ean13', group: 'groceries' },
    lidl: { logo: logo('lidl'), colour: '#0050aa', format: 'qr', group: 'groceries' },
    plus: { logo: logo('plus'), colour: '#7fbb1d', format: 'qr', group: 'groceries' },
    vomar: { logo: logo('vomar'), colour: '#fc0816', format: 'code128', group: 'groceries' },
    hoogvliet: {
        logo: logo('hoogvliet', 'png'),
        colour: '#00ace7',
        format: 'code128',
        group: 'groceries'
    },
    dekamarkt: { logo: logo('dekamarkt'), colour: '#4eb051', format: 'code128', group: 'groceries' },
    ekoplaza: { logo: logo('ekoplaza'), colour: '#6d1f80', format: 'ean13', group: 'groceries' },
    poiesz: { logo: logo('poiesz'), colour: '#d07501', format: 'code128', group: 'groceries' },
    makro: { logo: logo('makro', 'png'), colour: '#002d72', format: 'code128', group: 'groceries' },
    kruidvat: { logo: logo('kruidvat'), colour: '#e2001a', format: 'code128', group: 'care' },
    etos: { logo: logo('etos'), colour: '#f4a5c7', format: 'code128', group: 'care' },
    rituals: { logo: logo('rituals'), colour: '#1a1919', format: 'code128', group: 'care' },
    hollandbarrett: {
        logo: logo('hollandbarrett'),
        colour: '#00594c',
        format: 'qr',
        group: 'care'
    },
    douglas: { logo: logo('douglas'), colour: '#161615', format: 'code128', group: 'care' },
    iciparisxl: {
        logo: logo('iciparisxl'),
        colour: '#ec008c',
        format: 'code128',
        group: 'care'
    },
    gamma: { logo: logo('gamma', 'png'), colour: '#003978', format: 'code128', group: 'diy' },
    karwei: { logo: logo('karwei', 'png'), colour: '#000000', format: 'code128', group: 'diy' },
    praxis: { logo: logo('praxis'), colour: '#f9d839', format: 'code128', group: 'diy' },
    hornbach: { logo: logo('hornbach'), colour: '#f99d27', format: 'qr', group: 'diy' },
    intratuin: { logo: logo('intratuin'), colour: '#47a23f', format: 'code128', group: 'diy' },
    welkoop: { logo: logo('welkoop'), colour: '#6b8832', format: 'code128', group: 'diy' },
    petsplace: { logo: logo('petsplace'), colour: '#dd0611', format: 'code128', group: 'pets' },
    maxizoo: { logo: logo('maxizoo', 'png'), colour: '#196428', format: 'code128', group: 'pets' },
    hubo: { logo: logo('hubo'), colour: '#ffd540', format: 'code128', group: 'diy' },
    hm: { logo: logo('hm'), colour: '#cc071e', format: 'qr', group: 'fashion' },
    ca: { logo: logo('ca'), colour: '#010202', format: 'code128', group: 'fashion' },
    wefashion: { logo: logo('wefashion'), colour: '#000000', format: 'qr', group: 'fashion' },
    hunkemoller: {
        logo: logo('hunkemoller'),
        colour: '#fbcccd',
        format: 'code128',
        group: 'fashion'
    },
    shoeby: { logo: logo('shoeby'), colour: '#1d1d1b', format: 'code128', group: 'fashion' },
    scapino: { logo: logo('scapino'), colour: '#e3051b', format: 'qr', group: 'fashion' },
    vanharen: {
        logo: logo('vanharen', 'png'),
        colour: '#ff5e1f',
        format: 'code128',
        group: 'fashion'
    },
    decathlon: { logo: logo('decathlon'), colour: '#3642b8', format: 'code128', group: 'fashion' },
    intersport: {
        logo: logo('intersport'),
        colour: '#164196',
        format: 'code128',
        group: 'fashion'
    },
    action: { logo: logo('action'), colour: '#001489', format: 'qr', group: 'other' },
    bijenkorf: { logo: logo('bijenkorf'), colour: '#f9e223', format: 'code128', group: 'other' },
    hema: { logo: logo('hema'), colour: '#e3191c', format: 'code128', group: 'other' },
    ikea: { logo: logo('ikea'), colour: '#0058a3', format: 'code128', group: 'other' },
    mediamarkt: { logo: logo('mediamarkt'), colour: '#df0000', format: 'qr', group: 'other' },
    airmiles: {
        logo: logo('airmiles', 'png'),
        colour: '#007ce1',
        format: 'code128',
        group: 'other'
    },
    anwb: { logo: logo('anwb'), colour: '#ffcd00', format: 'code128', group: 'other' },
    avia: { logo: logo('avia'), colour: '#e10000', format: 'code128', group: 'other' },
    texaco: { logo: logo('texaco'), colour: '#ff0000', format: 'code128', group: 'other' },
    louis: { logo: logo('louis'), colour: '#ce1e1e', format: 'code128', group: 'other' },
    shell: { logo: logo('shell'), colour: '#dd1d21', format: 'code128', group: 'other' },
    other: { format: 'code128', group: 'other' }
};

export const CARD_SHOP_BRANDS = Object.fromEntries(
    CARD_SHOPS.map((shop) => [shop, { ...BRANDS[shop], name: CARD_SHOP_NAMES[shop] }])
) as Record<CardShop, CardShopBrand>;

export const CARD_SHOPS_BY_GROUP: ReadonlyArray<{ group: CardShopGroup; shops: ReadonlyArray<CardShop> }> =
    CARD_SHOP_GROUPS.map((group) => ({
        group,
        shops: CARD_SHOPS.filter((shop) => CARD_SHOP_BRANDS[shop].group === group)
    }));
