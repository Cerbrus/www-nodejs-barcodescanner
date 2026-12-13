export const CARD_SHOPS = [
    'action',
    'airmiles',
    'ah',
    'anwb',
    'avia',
    'bijenkorf',
    'ca',
    'decathlon',
    'dekamarkt',
    'douglas',
    'ekoplaza',
    'etos',
    'gamma',
    'hm',
    'hema',
    'hollandbarrett',
    'hoogvliet',
    'hornbach',
    'hubo',
    'hunkemoller',
    'iciparisxl',
    'ikea',
    'intersport',
    'intratuin',
    'jumbo',
    'karwei',
    'kruidvat',
    'lidl',
    'louis',
    'makro',
    'maxizoo',
    'mediamarkt',
    'petsplace',
    'plus',
    'poiesz',
    'praxis',
    'rituals',
    'scapino',
    'shell',
    'shoeby',
    'texaco',
    'vanharen',
    'vomar',
    'welkoop',
    'wefashion',
    'other'
] as const;
export type CardShop = (typeof CARD_SHOPS)[number];

export const CARD_FORMATS = ['ean13', 'ean8', 'code128', 'qr'] as const;
export type CardFormat = (typeof CARD_FORMATS)[number];

export const MAX_CARD_NAME_LENGTH = 40;
export const MAX_CARD_CODE_LENGTH = 500;
export const MAX_CODE128_LENGTH = 48;
export const MAX_CARD_DETAILS_LENGTH = 500;

export interface MembershipCardInput {
    shop: CardShop;
    name: string;
    format: CardFormat;
    code: string;
    details: string;
    favourite?: boolean;
}

export interface MembershipCard extends MembershipCardInput {
    id: number;
    favourite: boolean;
    createdAt: string;
}

export type CardProblem = 'name' | 'code';

const EAN_LENGTHS: Partial<Record<CardFormat, number>> = { ean13: 13, ean8: 8 };
const CODE128_TEXT = /^[\x20-\x7e]+$/;
const SPACES = /\s+/g;
const DIGITS = /^\d+$/;

export function eanCheckDigit(digits: string): number {
    const sum = [...digits]
        .reverse()
        .reduce((total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 3 : 1), 0);

    return (10 - (sum % 10)) % 10;
}

export function cleanCardCode(format: CardFormat, code: string): string {
    const bare = code.replace(SPACES, '');

    return EAN_LENGTHS[format] || DIGITS.test(bare) ? bare : code.trim();
}

export function cardCodeFits(format: CardFormat, code: string): boolean {
    const eanLength = EAN_LENGTHS[format];
    if (eanLength) {
        return (
            code.length === eanLength && DIGITS.test(code) && eanCheckDigit(code.slice(0, -1)) === Number(code.at(-1))
        );
    }
    if (format === 'code128') {
        return code.length <= MAX_CODE128_LENGTH && CODE128_TEXT.test(code);
    }

    return code.length > 0 && code.length <= MAX_CARD_CODE_LENGTH;
}

export function cleanCard(input: MembershipCardInput): MembershipCardInput {
    return {
        ...input,
        name: input.name.trim().replace(SPACES, ' '),
        code: cleanCardCode(input.format, input.code),
        details: input.details.trim()
    };
}

export function cardProblem(input: MembershipCardInput): CardProblem | undefined {
    const card = cleanCard(input);
    if (card.name.length > MAX_CARD_NAME_LENGTH || (card.shop === 'other' && !card.name)) {
        return 'name';
    }

    return cardCodeFits(card.format, card.code) ? undefined : 'code';
}
