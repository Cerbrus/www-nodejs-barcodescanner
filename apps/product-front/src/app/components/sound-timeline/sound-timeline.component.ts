import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { BUZZ_RATE, DEFAULT_NOTE_HZ, SoundBlock } from '@barcodescanner/shared';

interface Wave {
    kind: SoundBlock['kind'];
    path: string;
}

const MIDDLE = 20;
const AMPLITUDE = 16;
const SAMPLES_PER_CYCLE = 8;
const PITCH_SPREAD = 0.75;
const SHORTEST_SCALE = 1000;

interface Density {
    sine: number;
    tooth: number;
}

const DETAILED: Density = { sine: 25, tooth: 8 };
const COMPACT: Density = { sine: 90, tooth: 40 };

const point = (x: number, y: number): string => `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`;

const cyclesPerMs = (hz: number, density: Density): number => (hz / DEFAULT_NOTE_HZ) ** PITCH_SPREAD / density.sine;

function sine(start: number, ms: number, density: Density, hz: number, toHz = hz): Array<string> {
    const from = cyclesPerMs(hz, density);
    const to = cyclesPerMs(toHz, density);
    const cycles = Math.max(1, Math.round((ms * (from + to)) / 2));
    const samples = cycles * SAMPLES_PER_CYCLE * (from === to ? 1 : 2);

    return Array.from({ length: samples + 1 }, (_, index) => {
        const at = index / samples;
        const turns = (cycles * (from * at + ((to - from) * at * at) / 2)) / ((from + to) / 2);

        return point(start + ms * at, MIDDLE - AMPLITUDE * Math.sin(2 * Math.PI * turns));
    });
}

function trill(start: number, ms: number, rate: number, density: Density, hz: number): Array<string> {
    const beats = Math.max(1, Math.round((rate * ms) / 1000));
    const period = ms / beats;

    return Array.from({ length: beats }, (_, beat) => {
        const from = start + beat * period;
        return [...sine(from, period / 2, density, hz), point(from + period, MIDDLE)];
    }).flat();
}

function sawtooth(start: number, ms: number, density: Density, hz: number): Array<string> {
    const wanted = ((BUZZ_RATE * ms) / 1000) * (hz / DEFAULT_NOTE_HZ) ** PITCH_SPREAD;
    const teeth = Math.max(1, Math.round(Math.min(wanted, ms / density.tooth)));
    const width = ms / teeth;

    return Array.from({ length: teeth }, (_, tooth) => {
        const from = start + tooth * width;
        return [point(from, MIDDLE + AMPLITUDE), point(from + width, MIDDLE - AMPLITUDE)];
    }).flat();
}

function pointsOf(block: SoundBlock, start: number, density: Density): Array<string> {
    const { kind, ms, rate, hz = DEFAULT_NOTE_HZ } = block;
    if (kind === 'beep') {
        return sine(start, ms, density, hz);
    }
    if (kind === 'slide') {
        return sine(start, ms, density, hz, block.toHz ?? hz);
    }
    if (kind === 'trill') {
        return trill(start, ms, rate ?? 1, density, hz);
    }
    if (kind === 'buzz') {
        return sawtooth(start, ms, density, hz);
    }

    return [point(start, MIDDLE), point(start + ms, MIDDLE)];
}

function waves(blocks: Array<SoundBlock>, density: Density): Array<Wave> {
    let x = 0;

    return blocks.map((block) => {
        const start = x;
        x += block.ms;

        return { kind: block.kind, path: `M${pointsOf(block, start, density).join(' L')}` };
    });
}

@Component({
    selector: 'app-sound-timeline',
    standalone: true,
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './sound-timeline.component.html',
    styleUrl: './sound-timeline.component.scss'
})
export class SoundTimelineComponent {
    public readonly blocks = input.required<Array<SoundBlock>>();
    public readonly compact = input(false);

    protected readonly waves = computed(() => waves(this.blocks(), this.compact() ? COMPACT : DETAILED));
    protected readonly scale = computed(() =>
        Math.max(
            SHORTEST_SCALE,
            this.blocks().reduce((total, block) => total + block.ms, 0)
        )
    );
}
