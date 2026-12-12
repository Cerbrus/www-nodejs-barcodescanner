import { TestBed } from '@angular/core/testing';
import {
    BarcodeFormat,
    BinaryBitmap,
    Code128Reader,
    DecodeHintType,
    HybridBinarizer,
    MultiFormatReader,
    RGBLuminanceSource
} from '@zxing/library';

import { CardFormat } from '@barcodescanner/shared';

import { CODE128_PATTERN_COUNT, code128Widths, linearModules, qrModules } from '../../card-code';
import { CardCodeComponent } from './card-code.component';

const QUIET_ZONE = 10;
const PIXELS_A_MODULE = 4;
const ROWS = 40;
const WHITE = 255;
const FORMATS = [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.CODE_128, BarcodeFormat.QR_CODE];

interface Read {
    text: string;
    format: BarcodeFormat;
}

function decode(rows: Array<Array<boolean>>, quietZone: number): Read {
    const width = (rows[0].length + quietZone * 2) * PIXELS_A_MODULE;
    const height = (rows.length + quietZone * 2) * PIXELS_A_MODULE;
    const pixels = new Uint8ClampedArray(width * height).fill(WHITE);
    rows.forEach((row, y) =>
        row.forEach((dark, x) => {
            if (!dark) {
                return;
            }
            for (let dy = 0; dy < PIXELS_A_MODULE; dy++) {
                const start = ((y + quietZone) * PIXELS_A_MODULE + dy) * width + (x + quietZone) * PIXELS_A_MODULE;
                pixels.fill(0, start, start + PIXELS_A_MODULE);
            }
        })
    );
    const reader = new MultiFormatReader();
    reader.setHints(new Map<DecodeHintType, unknown>([[DecodeHintType.POSSIBLE_FORMATS, FORMATS]]));
    const result = reader.decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(pixels, width, height))));

    return { text: result.getText(), format: result.getBarcodeFormat() };
}

function readLinear(format: Exclude<CardFormat, 'qr'>, code: string): Read {
    const modules = linearModules(format, code);

    return decode(
        Array.from({ length: ROWS }, () => modules),
        QUIET_ZONE
    );
}

describe('CardCodeComponent', () => {
    const show = (format: CardFormat, code: string): HTMLElement => {
        TestBed.configureTestingModule({ imports: [CardCodeComponent] });
        const fixture = TestBed.createComponent(CardCodeComponent);
        fixture.componentRef.setInput('format', format);
        fixture.componentRef.setInput('code', code);
        fixture.componentRef.setInput('label', 'Albert Heijn');
        fixture.detectChanges();

        return fixture.nativeElement as HTMLElement;
    };

    it('draws EAN codes that the camera decoder reads back', () => {
        expect(readLinear('ean13', '2620000000008')).toEqual({ text: '2620000000008', format: BarcodeFormat.EAN_13 });
        expect(readLinear('ean13', '8710400335481')).toEqual({ text: '8710400335481', format: BarcodeFormat.EAN_13 });
        expect(readLinear('ean8', '87104004')).toEqual({ text: '87104004', format: BarcodeFormat.EAN_8 });
    });

    it('draws Code 128 for text and, packed in pairs, for an even run of digits', () => {
        const code128 = (text: string): Read => ({ text, format: BarcodeFormat.CODE_128 });

        expect(readLinear('code128', 'AB-1234 xyz~')).toEqual(code128('AB-1234 xyz~'));
        expect(readLinear('code128', '0012345678')).toEqual(code128('0012345678'));
        expect(readLinear('code128', '12345')).toEqual(code128('12345'));
        expect(linearModules('code128', '0012345678').length).toBeLessThan(
            linearModules('code128', '001234567').length
        );
    });

    it('uses the same Code 128 patterns as the decoder', () => {
        const patterns = (Code128Reader as unknown as { CODE_PATTERNS: Array<Int32Array> }).CODE_PATTERNS;

        expect(CODE128_PATTERN_COUNT).toBe(patterns.length);
        patterns.forEach((pattern, value) => expect(code128Widths(value)).toBe(Array.from(pattern).join('')));
    });

    it('draws a QR code that reads back, accents included', () => {
        expect(decode(qrModules('LIDL-123 é€'), 4)).toEqual({ text: 'LIDL-123 é€', format: BarcodeFormat.QR_CODE });
    });

    it('shows a barcode as a wide picture and a QR code as a square one, named by its label', () => {
        const barcode = show('ean13', '2620000000008').querySelector('svg') as SVGElement;

        expect(barcode.getAttribute('viewBox')).toBe('0 0 115 46');
        expect(barcode.getAttribute('aria-label')).toBe('Albert Heijn');
        expect(barcode.classList.contains('square')).toBe(false);
        expect(barcode.querySelector('path')?.getAttribute('d')).toMatch(/^M10 0h1v46h-1z/);

        TestBed.resetTestingModule();
        const qr = show('qr', 'abc').querySelector('svg') as SVGElement;
        const [, , width, height] = (qr.getAttribute('viewBox') ?? '').split(' ');

        expect(width).toBe(height);
        expect(qr.classList.contains('square')).toBe(true);
    });

    it('draws nothing for a code that does not fit its format', () => {
        expect(show('ean13', '2620000000001').querySelector('svg')).toBeNull();
    });
});
