import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    afterNextRender,
    inject,
    output,
    signal,
    viewChild
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { IScannerControls } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';

import { CardFormat } from '@barcodescanner/shared';

import { TurningReader } from '../../pages/scan/turning-reader';
import { IconComponent } from '../icon/icon.component';

export interface ReadCard {
    format: CardFormat;
    code: string;
}

interface Decoded {
    getText(): string;
    getBarcodeFormat(): BarcodeFormat;
}

type ScannerState = 'starting' | 'running' | 'blocked' | 'unsupported' | 'unread';

const SCAN_INTERVAL_MILLISECONDS = 150;
const FORMATS = new Map<BarcodeFormat, CardFormat>([
    [BarcodeFormat.EAN_13, 'ean13'],
    [BarcodeFormat.UPC_A, 'ean13'],
    [BarcodeFormat.EAN_8, 'ean8'],
    [BarcodeFormat.CODE_128, 'code128'],
    [BarcodeFormat.QR_CODE, 'qr']
]);

@Component({
    selector: 'app-card-scanner',
    standalone: true,
    imports: [TranslatePipe, IconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './card-scanner.component.html',
    styleUrl: './card-scanner.component.scss'
})
export class CardScannerComponent {
    public readonly read = output<ReadCard>();

    protected readonly state = signal<ScannerState>('starting');

    private readonly video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
    private readonly reader = new TurningReader(
        new Map<DecodeHintType, unknown>([[DecodeHintType.POSSIBLE_FORMATS, [...FORMATS.keys()]]]),
        { delayBetweenScanAttempts: SCAN_INTERVAL_MILLISECONDS }
    );

    private controls?: IScannerControls;

    constructor() {
        afterNextRender(() => this.startCamera());
        inject(DestroyRef).onDestroy(() => this.controls?.stop());
    }

    protected async readPicture(field: HTMLInputElement): Promise<void> {
        const [file] = Array.from(field.files ?? []);
        field.value = '';
        if (!file) {
            return;
        }

        const address = URL.createObjectURL(file);
        try {
            this.take(await this.reader.decodeFromImageUrl(address));
        } catch {
            this.state.set('unread');
        } finally {
            URL.revokeObjectURL(address);
        }
    }

    private async startCamera(): Promise<void> {
        if (!navigator.mediaDevices?.getUserMedia) {
            this.state.set('unsupported');
            return;
        }

        try {
            this.controls = await this.reader.decodeFromConstraints(
                { audio: false, video: { facingMode: { ideal: 'environment' } } },
                this.video().nativeElement,
                (result) => {
                    if (result) {
                        this.take(result);
                    }
                }
            );
            this.state.set('running');
        } catch {
            this.state.set('blocked');
        }
    }

    private take(result: Decoded): void {
        const format = FORMATS.get(result.getBarcodeFormat());
        if (!format) {
            return;
        }

        const text = result.getText();
        this.read.emit({ format, code: result.getBarcodeFormat() === BarcodeFormat.UPC_A ? `0${text}` : text });
    }
}
