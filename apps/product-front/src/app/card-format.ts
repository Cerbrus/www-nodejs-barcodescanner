import { CARD_FORMATS, CardFormat, cardCodeFits, cleanCardCode, eanCheckDigit } from '@barcodescanner/shared';

const SPACES = /\s+/g;

export function cardFormatOf(code: string, usual: CardFormat, kept?: CardFormat): CardFormat {
    const fits = (format?: CardFormat): format is CardFormat =>
        !!format && cardCodeFits(format, cleanCardCode(format, code));
    const body = code.replace(SPACES, '').slice(0, -1);
    const ean = CARD_FORMATS.find(
        (format) => format.startsWith('ean') && cardCodeFits(format, body + eanCheckDigit(body))
    );

    return [kept, ean, usual].find(fits) ?? ean ?? CARD_FORMATS.find(fits) ?? usual;
}
