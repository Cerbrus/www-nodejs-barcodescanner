import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    ViewEncapsulation,
    afterRenderEffect,
    computed,
    inject,
    input,
    viewChild
} from '@angular/core';
import type { AbcVisualParams, renderAbc } from 'abcjs';

import { SoundBlock } from '@barcodescanner/shared';

import { SoundPlayerService } from '../../services/sound-player.service';
import { soundNotation } from '../../sound-notation';

export type StaffSize = 'compact' | 'full' | 'editor';

interface StaffLook {
    zoom?: number;
    minPadding: number;
    spacesAbove: number;
    spacesBelow: number;
}

const LOOKS: Record<StaffSize, StaffLook> = {
    compact: { minPadding: 4, spacesAbove: 2.5, spacesBelow: 2 },
    full: { zoom: 0.8, minPadding: 0, spacesAbove: 4, spacesBelow: 2.5 },
    editor: { zoom: 1.2, minPadding: 0, spacesAbove: 4, spacesBelow: 2.5 }
};

const NARROWEST_STAFF = 1;
const UNMEASURED_WIDTH = 320;
const SPACES_IN_STAFF = 4;
const STRETCH_ALWAYS = 1;

function renderOptions(look: StaffLook, width: number): AbcVisualParams {
    return {
        responsive: 'resize',
        foregroundColor: 'currentColor',
        add_classes: true,
        ariaLabel: '',
        paddingtop: 0,
        paddingbottom: 0,
        paddingleft: 0,
        paddingright: 0,
        minPadding: look.minPadding,
        staffwidth: look.zoom ? (width || UNMEASURED_WIDTH) / look.zoom : NARROWEST_STAFF,
        format: { stretchlast: STRETCH_ALWAYS }
    };
}

function cropToStaff(drawing: HTMLElement, look: StaffLook): void {
    drawing.removeAttribute('style');
    const svg = drawing.querySelector('svg');
    const lines = Array.from(drawing.querySelectorAll<SVGGraphicsElement>('.abcjs-staff > path'));
    if (!svg || !lines.length) {
        return;
    }
    svg.removeAttribute('style');
    const [left, , width] = (svg.getAttribute('viewBox') ?? '').split(' ').map(Number);
    const top = lines[0].getBBox().y;
    const space = (lines[lines.length - 1].getBBox().y - top) / SPACES_IN_STAFF;
    const height = (SPACES_IN_STAFF + look.spacesAbove + look.spacesBelow) * space;
    svg.setAttribute('viewBox', [left, top - look.spacesAbove * space, width, height].join(' '));
}

function widthToFill(drawing: HTMLElement): number | undefined {
    const [, , width, height] = (drawing.querySelector('svg')?.getAttribute('viewBox') ?? '').split(' ').map(Number);
    if (!width || !height || !drawing.clientWidth || !drawing.clientHeight) {
        return undefined;
    }
    const slot = (drawing.clientWidth * height) / drawing.clientHeight;

    return width < slot ? slot : undefined;
}

function markSounding(drawing: HTMLElement, notes: Array<number>): void {
    drawing.querySelectorAll('.sounding').forEach((note) => note.classList.remove('sounding'));
    for (const note of notes) {
        drawing.querySelectorAll(`.abcjs-note.abcjs-n${note}`).forEach((drawn) => drawn.classList.add('sounding'));
    }
}

interface Abcjs {
    renderAbc: typeof renderAbc;
    default?: { renderAbc: typeof renderAbc };
}

@Component({
    selector: 'app-sound-staff',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    encapsulation: ViewEncapsulation.None,
    host: { '[attr.data-size]': 'size()' },
    templateUrl: './sound-staff.component.html',
    styleUrl: './sound-staff.component.scss'
})
export class SoundStaffComponent {
    public readonly blocks = input.required<Array<SoundBlock>>();
    public readonly size = input<StaffSize>('compact');

    private readonly player = inject(SoundPlayerService);
    private readonly notation = computed(() => soundNotation(this.blocks()));
    private readonly drawing = viewChild.required<ElementRef<HTMLElement>>('drawing');
    private readonly sounding = computed(() => {
        const playing = this.player.playing();

        return playing?.blocks === this.blocks() ? (this.notation().notesOfBlock[playing.index] ?? []) : [];
    });

    constructor() {
        afterRenderEffect(() => {
            const drawing = this.drawing().nativeElement;
            const { abc } = this.notation();
            const look = LOOKS[this.size()];
            void import('abcjs').then((abcjs: Abcjs) => {
                const { renderAbc } = abcjs.default ?? abcjs;
                const options = renderOptions(look, drawing.clientWidth);
                renderAbc(drawing, abc, options);
                cropToStaff(drawing, look);
                const fill = look.zoom ? undefined : widthToFill(drawing);
                if (fill) {
                    renderAbc(drawing, abc, { ...options, staffwidth: fill });
                    cropToStaff(drawing, look);
                }
                markSounding(drawing, this.sounding());
            });
        });
        afterRenderEffect(() => markSounding(this.drawing().nativeElement, this.sounding()));
    }
}
