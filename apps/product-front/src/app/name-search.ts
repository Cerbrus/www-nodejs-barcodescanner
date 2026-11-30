import { productNameKey } from '@barcodescanner/shared';

export const matchesName = (name: string, term: string): boolean => productNameKey(name).includes(productNameKey(term));

export const hasExactName = (items: ReadonlyArray<{ name: string }>, term: string): boolean => {
    const key = productNameKey(term);

    return items.some((item) => productNameKey(item.name) === key);
};
