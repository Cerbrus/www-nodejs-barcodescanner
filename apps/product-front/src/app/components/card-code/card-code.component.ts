import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { CardFormat, cardCodeFits } from '@barcodescanner/shared';

import { linearModules, qrModules } from '../../card-code';

const QR_QUIET_ZONE = 4;
const LINEAR_QUIET_ZONE = 10;
const LINEAR_HEIGHT_SHARE = 0.4;

interface Drawing {
    path: string;
    width: number;
    height: number;
}

function linearDrawing(modules: Array<boolean>): Drawing {
    const width = modules.length + LINEAR_QUIET_ZONE * 2;
    const height = Math.round(width * LINEAR_HEIGHT_SHARE);
    const path = modules.map((dark, x) => (dark ? `M${x + LINEAR_QUIET_ZONE} 0h1v${height}h-1z` : '')).join('');

    return { path, width, height };
}

function qrDrawing(modules: Array<Array<boolean>>): Drawing {
    const size = modules.length + QR_QUIET_ZONE * 2;
    const path = modules
        .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x + QR_QUIET_ZONE} ${y + QR_QUIET_ZONE}h1v1h-1z` : '')))
        .join('');

    return { path, width: size, height: size };
}

@Component({
    selector: 'app-card-code',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './card-code.component.html',
    styleUrl: './card-code.component.scss'
})
export class CardCodeComponent {
    public readonly format = input.required<CardFormat>();
    public readonly code = input.required<string>();
    public readonly label = input.required<string>();
    public readonly asBytes = input(false);

    protected readonly drawing = computed<Drawing | undefined>(() => {
        const format = this.format();
        const code = this.code();
        if (!cardCodeFits(format, code)) {
            return undefined;
        }

        return format === 'qr'
            ? qrDrawing(qrModules(code, this.asBytes()))
            : linearDrawing(linearModules(format, code));
    });
}
