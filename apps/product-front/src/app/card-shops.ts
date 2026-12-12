import { CARD_SHOPS, CardFormat, CardShop, MembershipCard } from '@barcodescanner/shared';

export const CARD_SHOP_GROUPS = ['groceries', 'care', 'diy', 'pets', 'fashion', 'other'] as const;
export type CardShopGroup = (typeof CARD_SHOP_GROUPS)[number];

export interface CardShopBrand {
    name?: string;
    logo?: string;
    colour?: string;
    format: CardFormat;
    group: CardShopGroup;
}

const logo = (shop: CardShop): string => `assets/shops/${shop}.svg`;

export const CARD_SHOP_BRANDS: Record<CardShop, CardShopBrand> = {
    ah: { name: 'Albert Heijn', logo: logo('ah'), colour: '#00ade6', format: 'ean13', group: 'groceries' },
    jumbo: { name: 'Jumbo', logo: logo('jumbo'), colour: '#fcbf00', format: 'ean13', group: 'groceries' },
    lidl: { name: 'Lidl', logo: logo('lidl'), colour: '#0050aa', format: 'qr', group: 'groceries' },
    plus: { name: 'PLUS', logo: logo('plus'), colour: '#7fbb1d', format: 'qr', group: 'groceries' },
    vomar: { name: 'Vomar', logo: logo('vomar'), colour: '#fc0816', format: 'code128', group: 'groceries' },
    hoogvliet: { name: 'Hoogvliet', colour: '#00ace7', format: 'code128', group: 'groceries' },
    dekamarkt: { name: 'DekaMarkt', logo: logo('dekamarkt'), colour: '#4eb051', format: 'code128', group: 'groceries' },
    ekoplaza: { name: 'Ekoplaza', logo: logo('ekoplaza'), colour: '#6d1f80', format: 'ean13', group: 'groceries' },
    poiesz: { name: 'Poiesz', colour: '#d07501', format: 'code128', group: 'groceries' },
    makro: { name: 'Makro', logo: logo('makro'), colour: '#ed1c24', format: 'code128', group: 'groceries' },
    kruidvat: { name: 'Kruidvat', logo: logo('kruidvat'), colour: '#e2001a', format: 'code128', group: 'care' },
    etos: { name: 'Etos', logo: logo('etos'), colour: '#f4a5c7', format: 'code128', group: 'care' },
    rituals: { name: 'Rituals', colour: '#1a1919', format: 'code128', group: 'care' },
    hollandbarrett: { name: 'Holland & Barrett', colour: '#00594c', format: 'qr', group: 'care' },
    douglas: { name: 'Douglas', logo: logo('douglas'), colour: '#161615', format: 'code128', group: 'care' },
    iciparisxl: {
        name: 'ICI Paris XL',
        logo: logo('iciparisxl'),
        colour: '#ec008c',
        format: 'code128',
        group: 'care'
    },
    gamma: { name: 'Gamma', colour: '#003978', format: 'code128', group: 'diy' },
    praxis: { name: 'Praxis', logo: logo('praxis'), colour: '#f9d839', format: 'code128', group: 'diy' },
    hornbach: { name: 'Hornbach', logo: logo('hornbach'), colour: '#f99d27', format: 'qr', group: 'diy' },
    intratuin: { name: 'Intratuin', colour: '#47a23f', format: 'code128', group: 'diy' },
    welkoop: { name: 'Welkoop', colour: '#6b8832', format: 'code128', group: 'diy' },
    petsplace: { name: 'Pets Place', colour: '#dd0611', format: 'code128', group: 'pets' },
    maxizoo: { name: 'Maxi Zoo', colour: '#196428', format: 'code128', group: 'pets' },
    hubo: { name: 'Hubo', logo: logo('hubo'), colour: '#ffd540', format: 'code128', group: 'diy' },
    hm: { name: 'H&M', logo: logo('hm'), colour: '#cc071e', format: 'qr', group: 'fashion' },
    ca: { name: 'C&A', logo: logo('ca'), colour: '#010202', format: 'code128', group: 'fashion' },
    wefashion: { name: 'WE Fashion', logo: logo('wefashion'), colour: '#000000', format: 'qr', group: 'fashion' },
    hunkemoller: {
        name: 'Hunkemöller',
        logo: logo('hunkemoller'),
        colour: '#fbcccd',
        format: 'code128',
        group: 'fashion'
    },
    shoeby: { name: 'Shoeby', logo: logo('shoeby'), colour: '#1d1d1b', format: 'code128', group: 'fashion' },
    scapino: { name: 'Scapino', colour: '#e3051b', format: 'qr', group: 'fashion' },
    vanharen: { name: 'vanHaren', colour: '#ff5e1f', format: 'code128', group: 'fashion' },
    decathlon: { name: 'Decathlon', logo: logo('decathlon'), colour: '#3642b8', format: 'code128', group: 'fashion' },
    intersport: {
        name: 'Intersport',
        logo: logo('intersport'),
        colour: '#164196',
        format: 'code128',
        group: 'fashion'
    },
    action: { name: 'Action', logo: logo('action'), colour: '#001489', format: 'qr', group: 'other' },
    bijenkorf: { name: 'de Bijenkorf', logo: logo('bijenkorf'), colour: '#f9e223', format: 'code128', group: 'other' },
    hema: { name: 'HEMA', logo: logo('hema'), colour: '#e3191c', format: 'code128', group: 'other' },
    ikea: { name: 'IKEA Family', logo: logo('ikea'), colour: '#0058a3', format: 'code128', group: 'other' },
    mediamarkt: { name: 'MediaMarkt', logo: logo('mediamarkt'), colour: '#df0000', format: 'qr', group: 'other' },
    airmiles: { name: 'Air Miles', logo: logo('airmiles'), colour: '#007ce1', format: 'code128', group: 'other' },
    shell: { name: 'Shell', logo: logo('shell'), colour: '#dd1d21', format: 'code128', group: 'other' },
    other: { format: 'code128', group: 'other' }
};

export const CARD_SHOPS_BY_GROUP: ReadonlyArray<{ group: CardShopGroup; shops: ReadonlyArray<CardShop> }> =
    CARD_SHOP_GROUPS.map((group) => ({
        group,
        shops: CARD_SHOPS.filter((shop) => CARD_SHOP_BRANDS[shop].group === group)
    }));

export const cardTitle = ({ shop, name }: Pick<MembershipCard, 'shop' | 'name'>): string =>
    [CARD_SHOP_BRANDS[shop].name, name].filter(Boolean).join(' · ');
