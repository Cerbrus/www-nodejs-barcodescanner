import { TestBed } from '@angular/core/testing';

import { SoundBlock } from '@barcodescanner/shared';

import { SoundTimelineComponent } from './sound-timeline.component';

describe('SoundTimelineComponent', () => {
    const draw = (blocks: Array<SoundBlock>, compact = false): Array<{ kind: string; d: string }> => {
        const fixture = TestBed.createComponent(SoundTimelineComponent);
        fixture.componentRef.setInput('blocks', blocks);
        fixture.componentRef.setInput('compact', compact);
        fixture.detectChanges();

        return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('path'), (path) => ({
            kind: path.getAttribute('class') ?? '',
            d: path.getAttribute('d') ?? ''
        }));
    };
    const points = (d: string): Array<[number, number]> =>
        d
            .slice(1)
            .split(' L')
            .map((pair) => pair.split(' ').map(Number) as [number, number]);

    const cycles = (wave: Array<[number, number]>): number =>
        wave.filter(([, y], index) => index && y < 20 !== wave[index - 1][1] < 20).length / 2;

    it('draws a short sound on a one second scale and a longer one on its own length', () => {
        const viewBox = (blocks: Array<SoundBlock>): string | null => {
            const fixture = TestBed.createComponent(SoundTimelineComponent);
            fixture.componentRef.setInput('blocks', blocks);
            fixture.detectChanges();

            return (fixture.nativeElement as HTMLElement).querySelector('svg')?.getAttribute('viewBox') ?? null;
        };

        expect(viewBox([{ kind: 'beep', ms: 300, hz: 2093 }])).toBe('0 0 1000 40');
        expect(
            viewBox([
                { kind: 'beep', ms: 3000, hz: 2093 },
                { kind: 'pause', ms: 500 }
            ])
        ).toBe('0 0 3500 40');
    });

    it('draws each block as its own wave, one after the other on a one second scale', () => {
        const waves = draw([
            { kind: 'beep', ms: 100, hz: 2093 },
            { kind: 'pause', ms: 300 },
            { kind: 'trill', ms: 200, rate: 20, hz: 2093 },
            { kind: 'buzz', ms: 100, hz: 2093 },
            { kind: 'slide', ms: 200, hz: 2093, toHz: 3136 }
        ]);

        expect(waves.map((wave) => wave.kind)).toEqual(['beep', 'pause', 'trill', 'buzz', 'slide']);
        expect(waves.map((wave) => [points(wave.d)[0][0], points(wave.d).at(-1)?.[0]])).toEqual([
            [0, 100],
            [100, 400],
            [400, 600],
            [400 + 200, 700],
            [700, 900]
        ]);
    });

    it('draws a beep as a sine, a pause flat, a trill in bursts and a buzz as a sawtooth', () => {
        const [beep, pause, trill, buzz] = draw([
            { kind: 'beep', ms: 50, hz: 2093 },
            { kind: 'pause', ms: 50 },
            { kind: 'trill', ms: 100, rate: 20, hz: 2093 },
            { kind: 'buzz', ms: 50, hz: 2093 }
        ]).map((wave) => points(wave.d));

        expect(new Set(beep.map(([, y]) => y)).size).toBeGreaterThan(3);
        expect(pause.map(([, y]) => y)).toEqual([20, 20]);
        expect(trill.filter(([, y]) => y === 20).length).toBeGreaterThan(4);
        expect(buzz.map(([, y]) => y)).toEqual([36, 4, 36, 4, 36, 4]);
    });

    it('draws fewer waves in a small timeline, so the shapes stay visible', () => {
        const detailed = draw([{ kind: 'beep', ms: 500, hz: 2093 }]).map((wave) => points(wave.d).length);
        const compact = draw([{ kind: 'beep', ms: 500, hz: 2093 }], true).map((wave) => points(wave.d).length);

        expect(compact[0]).toBeLessThan(detailed[0] / 3);
    });

    it('draws a higher note with more waves than a lower one, in a beep and in a trill, large and small', () => {
        const beeps = (compact: boolean): Array<number> =>
            draw(
                [1047, 2093, 3951].map((hz) => ({ kind: 'beep', ms: 300, hz })),
                compact
            ).map((wave) => cycles(points(wave.d)));
        const trills = draw([1047, 3951].map((hz) => ({ kind: 'trill', ms: 400, rate: 5, hz }))).map((wave) =>
            cycles(points(wave.d))
        );

        expect(beeps(false)).toEqual([7, 12, 19]);
        expect(beeps(true)).toEqual([2, 3, 5]);
        expect(trills[1]).toBeGreaterThan(trills[0]);
    });

    it('draws a block without a note as the middle one', () => {
        const [bare, middle] = draw([
            { kind: 'beep', ms: 100 },
            { kind: 'beep', ms: 100, hz: 2093 }
        ]).map((wave) => points(wave.d).map(([, y]) => y));

        expect(bare).toEqual(middle);
    });

    it('draws a slide as one wave that gets denser going up and wider going down', () => {
        const halves = (hz: number, toHz: number): Array<number> => {
            const slide = points(draw([{ kind: 'slide', ms: 400, hz, toHz }])[0].d);

            return [slide.filter(([x]) => x <= 200), slide.filter(([x]) => x >= 200)].map(cycles);
        };
        const [upStart, upEnd] = halves(1047, 3951);
        const [downStart, downEnd] = halves(3951, 1047);

        expect(upEnd).toBeGreaterThan(upStart);
        expect(downStart).toBeGreaterThan(downEnd);
        expect(points(draw([{ kind: 'slide', ms: 400, hz: 1047, toHz: 3951 }])[0].d).at(-1)).toEqual([400, 20]);
    });
});
