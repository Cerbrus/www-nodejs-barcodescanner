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
import { DrawnSpan, soundNotation } from '../../sound-notation';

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

const LEAD_MS = 60;
const DRAWN_NOTES = '.abcjs-note, .abcjs-rest';
const MIN_OVERLAP = 0.5;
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
    const lines = Array.from(drawing.querySelectorAll<SVGGraphicsElement>('.abcjs-staff > path, .abcjs-staff > line'));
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

type Connections = Map<Element, Array<number>>;

function noteNumberOf(drawn: Element): number | undefined {
    const number = /(?:^| )abcjs-n(\d+)(?: |$)/.exec(drawn.getAttribute('class') ?? '')?.[1];

    return number === undefined ? undefined : Number(number);
}

function horizontalSpan(drawn: SVGGraphicsElement): [number, number] {
    const box = drawn.getBBox();

    return [box.x, box.x + box.width];
}

function beamConnections(drawing: HTMLElement): Connections {
    const beams = Array.from(drawing.querySelectorAll<SVGGraphicsElement>('.abcjs-beam-elem'));
    if (!beams.length) {
        return new Map();
    }
    const notes = Array.from(drawing.querySelectorAll<SVGGraphicsElement>(DRAWN_NOTES), (drawn) => ({
        number: noteNumberOf(drawn) ?? -1,
        span: horizontalSpan(drawn)
    }));

    return new Map(
        beams.map((beam) => {
            const [left, right] = horizontalSpan(beam);
            const under = notes.filter(({ span }) => Math.min(right, span[1]) - Math.max(left, span[0]) > MIN_OVERLAP);

            return [beam, under.map(({ number }) => number)];
        })
    );
}

function connectionsOf(drawing: HTMLElement, spans: Array<DrawnSpan>): Connections {
    const connections = beamConnections(drawing);
    drawing.querySelectorAll('[data-name="tie"]').forEach((tie) => {
        const start = /abcjs-start-m\d+-n(\d+)/.exec(tie.getAttribute('class') ?? '')?.[1];
        connections.set(tie, start === undefined ? [] : [Number(start)]);
    });
    const slides = spans.filter(({ slide }) => slide);
    drawing.querySelectorAll('[data-name="glissando"]').forEach((line, index) => {
        connections.set(line, slides[index]?.notes ?? []);
    });

    return connections;
}

function markSounding(drawing: HTMLElement, notes: Array<number>, connections: Connections): void {
    drawing.querySelectorAll(DRAWN_NOTES).forEach((drawn) => {
        drawn.classList.toggle('sounding', notes.includes(noteNumberOf(drawn) ?? -1));
    });
    connections.forEach((connected, connector) => {
        connector.classList.toggle(
            'sounding',
            connected.some((note) => notes.includes(note))
        );
    });
}

const sameNotes = (one: Array<number>, other: Array<number>): boolean =>
    one.length === other.length && one.every((note, index) => note === other[index]);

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
    private readonly sounding = computed(
        () => {
            const position = this.player.position();
            if (!position || position.blocks !== this.blocks()) {
                return [];
            }

            return this.notation()
                .spans.filter(({ fromMs, toMs }) => fromMs - LEAD_MS <= position.ms && position.ms < toMs)
                .flatMap(({ notes }) => notes);
        },
        { equal: sameNotes }
    );

    private connections: Connections = new Map();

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
                this.connections = connectionsOf(drawing, this.notation().spans);
                markSounding(drawing, this.sounding(), this.connections);
            });
        });
        afterRenderEffect(() => markSounding(this.drawing().nativeElement, this.sounding(), this.connections));
    }
}
