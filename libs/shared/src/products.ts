export const MAX_PRODUCT_NAME_LENGTH = 80;
export const MAX_EMOJI_LENGTH = 16;

export const cleanProductName = (name: string): string => name.trim().replace(/\s+/gu, ' ');

export const productNameKey = (name: string): string =>
    cleanProductName(name).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
