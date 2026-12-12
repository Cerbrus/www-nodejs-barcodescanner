import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BarcodeFormat } from '@zxing/library';

import { TranslateTesting } from '../../../testing/translate';
import { CardScannerComponent, ReadCard } from './card-scanner.component';

interface Decoded {
    getText(): string;
    getBarcodeFormat(): BarcodeFormat;
}

const camera = vi.hoisted(() => ({
    decoded: undefined as ((result?: Decoded) => void) | undefined,
    refuse: false,
    picture: undefined as Decoded | undefined,
    stop: vi.fn()
}));

vi.mock('@zxing/browser', () => ({
    BrowserMultiFormatReader: class {
        public decodeFromConstraints(
            _: unknown,
            __: unknown,
            callback: (result?: Decoded) => void
        ): Promise<{ stop(): void }> {
            if (camera.refuse) {
                return Promise.reject(new Error('NotAllowedError'));
            }
            camera.decoded = callback;

            return Promise.resolve({ stop: camera.stop });
        }

        public decodeFromImageUrl(): Promise<Decoded> {
            return camera.picture ? Promise.resolve(camera.picture) : Promise.reject(new Error('NotFoundException'));
        }
    }
}));

const seen = (text: string, format: BarcodeFormat): Decoded => ({
    getText: () => text,
    getBarcodeFormat: () => format
});

describe('CardScannerComponent', () => {
    let fixture: ComponentFixture<CardScannerComponent>;
    let read: Array<ReadCard>;

    const open = async (): Promise<HTMLElement> => {
        fixture = TestBed.createComponent(CardScannerComponent);
        fixture.componentInstance.read.subscribe((card) => read.push(card));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();

        return fixture.nativeElement as HTMLElement;
    };
    const choosePicture = async (scanner: HTMLElement): Promise<void> => {
        const field = scanner.querySelector('input[type=file]') as HTMLInputElement;
        Object.defineProperty(field, 'files', { configurable: true, value: [new File(['png'], 'kaart.png')] });
        field.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        fixture.detectChanges();
    };
    const notice = (scanner: HTMLElement): string | undefined => scanner.querySelector('.notice')?.textContent?.trim();

    beforeEach(() => {
        vi.clearAllMocks();
        read = [];
        camera.decoded = undefined;
        camera.refuse = false;
        camera.picture = undefined;
        Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn() } });
        URL.createObjectURL = vi.fn(() => 'blob:kaart');
        URL.revokeObjectURL = vi.fn();
        TestBed.configureTestingModule({ imports: [CardScannerComponent, TranslateTesting] });
    });

    it('hands over what the camera reads with its kind of code, and stops the camera when it goes', async () => {
        const scanner = await open();

        expect(notice(scanner)).toBeUndefined();

        camera.decoded?.(undefined);
        camera.decoded?.(seen('2620000000008', BarcodeFormat.EAN_13));
        camera.decoded?.(seen('LIDL-123', BarcodeFormat.QR_CODE));
        camera.decoded?.(seen('AB-12', BarcodeFormat.CODE_128));
        camera.decoded?.(seen('87104004', BarcodeFormat.EAN_8));
        camera.decoded?.(seen('012345678905', BarcodeFormat.UPC_A));
        camera.decoded?.(seen('x', BarcodeFormat.AZTEC));

        expect(read).toEqual([
            { format: 'ean13', code: '2620000000008' },
            { format: 'qr', code: 'LIDL-123' },
            { format: 'code128', code: 'AB-12' },
            { format: 'ean8', code: '87104004' },
            { format: 'ean13', code: '0012345678905' }
        ]);

        fixture.destroy();
        expect(camera.stop).toHaveBeenCalledTimes(1);
    });

    it('says so when the camera is refused or is not there', async () => {
        camera.refuse = true;
        expect(notice(await open())).toBe('cards.scanner.blocked');

        Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined });
        expect(notice(await open())).toBe('cards.scanner.unsupported');
    });

    it('reads the code from a chosen picture, and says so when it holds none', async () => {
        camera.refuse = true;
        const scanner = await open();

        await choosePicture(scanner);
        expect(notice(scanner)).toBe('cards.scanner.unread');
        expect(read).toEqual([]);

        camera.picture = seen('ACTION-9', BarcodeFormat.QR_CODE);
        await choosePicture(scanner);

        expect(read).toEqual([{ format: 'qr', code: 'ACTION-9' }]);
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:kaart');
    });
});
