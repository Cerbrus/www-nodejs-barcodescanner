import { SoundBlock } from '@barcodescanner/shared';

import { soundNotation } from './sound-notation';

const beep = (hz: number, ms: number): SoundBlock => ({ kind: 'beep', ms, hz });
const pause = (ms: number): SoundBlock => ({ kind: 'pause', ms });
const notes = (blocks: Array<SoundBlock>): string => soundNotation(blocks).abc.split('\n').at(-1) ?? '';

const C6 = 1047;
const B6 = 1976;
const C7 = 2093;
const CSHARP7 = 2217;
const DSHARP7 = 2489;
const E7 = 2637;
const G7 = 3136;
const B7 = 3951;

describe('the sheet music of a sound', () => {
    it('writes a line without title, bars or time signature, in 32nds, on a treble staff', () => {
        expect(soundNotation([beep(C7, 100)]).abc).toBe('X:1\nM:none\nL:1/32\nK:C\nc2');
    });

    it('writes a beep with a pause of about its own length as one note, rounding 10 ms away', () => {
        expect(notes([beep(C7, 80), pause(70), beep(C7, 80)])).toBe('c4 c2');
    });

    it('writes what is left of a longer pause after a note as a rest', () => {
        expect(notes([beep(C7, 100), pause(300)])).toBe('c4 z4');
    });

    it('holds a beep without such a pause, folds a very short pause into it, and rests on a pause of its own', () => {
        expect(notes([beep(C7, 200), pause(100), beep(C7, 100)])).toBe('c4 z2 c2');
        expect(notes([beep(C7, 200), pause(20), beep(C7, 200)])).toBe('c4 c4');
    });

    it('writes "Shave and a haircut" in E with the short notes as eighths', () => {
        const shave = [
            beep(E7, 200),
            pause(200),
            beep(B6, 100),
            pause(100),
            beep(B6, 100),
            pause(100),
            beep(CSHARP7, 200),
            pause(200),
            beep(B6, 200),
            pause(600),
            beep(DSHARP7, 200),
            pause(200),
            beep(E7, 400)
        ];

        expect(notes(shave)).toBe('e8 B4 B4 ^c8 B8 z8 ^d8 e8');
    });

    it('rounds a sound without a steady tempo to the nearest note values, and ties what no single value covers', () => {
        const speedingUp = [800, 520, 330, 210, 130].map((ms) => beep(C7, ms));

        expect(notes(speedingUp)).toBe('c12 c8 c4-c c3 c2');
        expect(notes([beep(C7, 100), pause(100), beep(C7, 500)])).toBe('c4 c8-c2');
    });

    it('writes a lone tick as a short note, never as nothing', () => {
        expect(notes([beep(C7, 20)])).toBe('c2');
        expect(notes([beep(C7, 20), pause(1000)])).toBe('c2 z32 z16 z');
    });

    it('writes the notes two octaves below their sound, from C6 to B7, and takes the nearest note for an odd pitch', () => {
        expect(
            notes([beep(C6, 100), pause(100), beep(B6, 100), pause(100), beep(C7, 100), pause(100), beep(B7, 100)])
        ).toBe('C4 B4 c4 b2');
        expect(notes([beep(2100, 100)])).toBe('c2');
        expect(notes([{ kind: 'beep', ms: 100 }])).toBe('c2');
    });

    it('writes a natural when a sharpened note returns without its sharp, and the sharp again after that', () => {
        expect(notes([beep(CSHARP7, 100), pause(100), beep(C7, 100), pause(100), beep(CSHARP7, 100)])).toBe(
            '^c4 =c4 ^c2'
        );
        expect(notes([beep(CSHARP7, 100), pause(100), beep(CSHARP7, 100)])).toBe('^c4 c2');
        expect(notes([beep(1109, 100), pause(100), beep(C7, 100)])).toBe('^C4 c2');
    });

    it('marks a trill with one, two or three tremolo slashes as it repeats in eighths, sixteenths or faster', () => {
        const trill = (rate: number, ms: number): string => notes([{ kind: 'trill', ms, rate, hz: C7 }]);

        expect(trill(4, 250)).toBe('!/!c4');
        expect(trill(4, 500)).toBe('!//!c4');
        expect(trill(20, 300)).toBe('!///!c4');
    });

    it('writes a buzz with a cross notehead, on every tied part', () => {
        expect(notes([{ kind: 'buzz', ms: 600, hz: B6 }])).toBe('!style=x!B4');
        expect(notes([beep(C7, 200), { kind: 'buzz', ms: 1000, hz: C7 }])).toBe('c4 !style=x!c16-!style=x!c4');
    });

    it('writes a slide as a note, a glissando and a short end note', () => {
        const slide = (hz: number, toHz: number, ms: number): string => notes([{ kind: 'slide', ms, hz, toHz }]);

        expect(slide(C7, G7, 200)).toBe('!glissando(!c3 !glissando)!g');
        expect(slide(C7, G7, 800)).toBe('!glissando(!c6 !glissando)!g2');
        expect(slide(CSHARP7, C6, 200)).toBe('!glissando(!^c3 !glissando)!C');
    });

    it('starts with a rest when a sound starts with a pause', () => {
        expect(notes([pause(100), beep(C7, 100)])).toBe('z2 c2');
    });

    it('tells when each drawn note and rest sounds, numbered in the order they are drawn', () => {
        const blocks: Array<SoundBlock> = [
            pause(100),
            beep(C7, 100),
            pause(100),
            { kind: 'buzz', ms: 0, hz: C7 },
            { kind: 'buzz', ms: 1000, hz: C7 },
            pause(300),
            { kind: 'slide', ms: 200, hz: C7, toHz: G7 }
        ];

        expect(notes(blocks)).toBe('z2 c4 !style=x!c16-!style=x!c4 z6 !glissando(!c3 !glissando)!g');
        expect(soundNotation(blocks).spans).toEqual([
            { notes: [0], fromMs: 0, toMs: 100 },
            { notes: [1], fromMs: 100, toMs: 200 },
            { notes: [2, 3], fromMs: 300, toMs: 1300 },
            { notes: [4], fromMs: 1300, toMs: 1600 },
            { notes: [5, 6], fromMs: 1600, toMs: 1800, slide: true }
        ]);
    });

    it('lets a staccato note sound only for its beep, and its rest start where the rest is written', () => {
        const blocks = [beep(C7, 100), pause(300)];

        expect(notes(blocks)).toBe('c4 z4');
        expect(soundNotation(blocks).spans).toEqual([
            { notes: [0], fromMs: 0, toMs: 100 },
            { notes: [1], fromMs: 200, toMs: 400 }
        ]);
    });
});
