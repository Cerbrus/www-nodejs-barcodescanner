import qrcode from 'qrcode-generator';

import { CardFormat } from '@barcodescanner/shared';

import { BARCODE_CONSTANTS } from './components/barcode/barcode.constants';
import { TParity } from './components/barcode/barcode.types';

type QRCode = ReturnType<typeof qrcode>;

const CODE128_PATTERNS = (
    '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 ' +
    '113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 ' +
    '212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 ' +
    '113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 ' +
    '314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 ' +
    '241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 ' +
    '214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 ' +
    '211232 2331112'
).split(' ');
const CODE128_START_B = 104;
const CODE128_START_C = 105;
const CODE128_STOP = 106;
const CODE128_MODULO = 103;
const FIRST_SET_B_CHARACTER = 32;
const DIGIT_PAIRS = /^(\d\d)+$/;
const QR_PARTS = /\d{7,}|(?:(?!\d{7})[^])+/g;
const QR_NUMERIC = /^\d+$/;
const QR_ALPHANUMERIC = /^[\dA-Z $%*+\-./:]+$/;

export const CODE128_PATTERN_COUNT = CODE128_PATTERNS.length;

export function code128Widths(value: number): string {
    return CODE128_PATTERNS[value];
}

function bits(pattern: string): Array<boolean> {
    return [...pattern].map((bit) => bit === '1');
}

function eanModules(code: string): Array<boolean> {
    const digits = [...code].map((digit) => BARCODE_CONSTANTS.encoding[Number(digit)]);
    const short = digits.length === 8;
    const half = short ? 4 : 6;
    const left = short ? digits.slice(0, half) : digits.slice(1, half + 1);
    const right = digits.slice(-half);
    const parity = short ? 'LLLL' : BARCODE_CONSTANTS.parity[digits[0].I];

    return bits(
        [
            BARCODE_CONSTANTS.guards.startEnd,
            ...left.map((digit, index) => digit[parity[index] as TParity]),
            BARCODE_CONSTANTS.guards.center,
            ...right.map((digit) => digit.R),
            BARCODE_CONSTANTS.guards.startEnd
        ].join('')
    );
}

function code128Modules(text: string): Array<boolean> {
    const pairs = DIGIT_PAIRS.test(text);
    const values = pairs
        ? (text.match(/\d\d/g) ?? []).map(Number)
        : [...text].map((character) => character.charCodeAt(0) - FIRST_SET_B_CHARACTER);
    const start = pairs ? CODE128_START_C : CODE128_START_B;
    const check = values.reduce((sum, value, index) => sum + value * (index + 1), start) % CODE128_MODULO;

    return [start, ...values, check, CODE128_STOP].flatMap((value) =>
        [...CODE128_PATTERNS[value]].flatMap((width, index) =>
            Array.from({ length: Number(width) }, () => index % 2 === 0)
        )
    );
}

export function linearModules(format: Exclude<CardFormat, 'qr'>, code: string): Array<boolean> {
    return format === 'code128' ? code128Modules(code) : eanModules(code);
}

function addBytes(code: QRCode, text: string): void {
    code.addData(String.fromCharCode(...new TextEncoder().encode(text)), 'Byte');
}

function packedQr(text: string): QRCode {
    const code = qrcode(0, 'L');
    for (const part of text.match(QR_PARTS) ?? []) {
        if (QR_NUMERIC.test(part)) {
            code.addData(part, 'Numeric');
        } else if (QR_ALPHANUMERIC.test(part)) {
            code.addData(part, 'Alphanumeric');
        } else {
            addBytes(code, part);
        }
    }

    return code;
}

function byteQr(text: string): QRCode {
    const code = qrcode(0, 'M');
    addBytes(code, text);

    return code;
}

export function qrModules(text: string, asBytes = false): Array<Array<boolean>> {
    const code = asBytes ? byteQr(text) : packedQr(text);
    code.make();
    const size = code.getModuleCount();

    return Array.from({ length: size }, (_, row) =>
        Array.from({ length: size }, (__, column) => code.isDark(row, column))
    );
}
