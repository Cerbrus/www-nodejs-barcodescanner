import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SoundBlock } from '@barcodescanner/shared';

import { PlayPosition, SoundPlayerService } from '../../services/sound-player.service';
import { soundNotation } from '../../sound-notation';
import { SoundStaffComponent, StaffSize } from './sound-staff.component';

const abc = vi.hoisted(() => ({ renderAbc: vi.fn() }));

vi.mock('abcjs', () => ({ default: abc }));

const BEEP: Array<SoundBlock> = [{ kind: 'beep', ms: 100, hz: 2093 }];
const TUNE: Array<SoundBlock> = [
    { kind: 'beep', ms: 200, hz: 2637 },
    { kind: 'pause', ms: 200 },
    { kind: 'beep', ms: 400, hz: 3136 }
];

interface Render {
    target: HTMLElement;
    notation: string;
    options: Record<string, unknown>;
}

describe('SoundStaffComponent', () => {
    let fixture: ComponentFixture<SoundStaffComponent>;
    let position: ReturnType<typeof signal<PlayPosition | undefined>>;

    const renders = (): Array<Render> =>
        abc.renderAbc.mock.calls.map(([target, notation, options]) => ({ target, notation, options }));

    const draw = async (blocks: Array<SoundBlock>, size?: StaffSize, count = 1): Promise<Render> => {
        fixture.componentRef.setInput('blocks', blocks);
        if (size) {
            fixture.componentRef.setInput('size', size);
        }
        fixture.detectChanges();
        await fixture.whenStable();
        await vi.waitFor(() => expect(abc.renderAbc).toHaveBeenCalledTimes(count));

        return renders()[count - 1];
    };

    const drawStaffLines = (target: HTMLElement, tag = 'path'): void => {
        target.setAttribute('style', 'padding-bottom: 56%');
        target.innerHTML = `<svg viewBox="0 0 120 90" style="position: absolute"><g class="abcjs-staff">${`<${tag}></${tag}>`.repeat(5)}</g></svg>`;
        target.querySelectorAll(tag).forEach((line, index) => {
            Object.assign(line, { getBBox: () => ({ y: 40 + index * 8 }) });
        });
    };

    beforeEach(() => {
        abc.renderAbc.mockReset();
        position = signal<PlayPosition | undefined>(undefined);
        TestBed.configureTestingModule({ providers: [{ provide: SoundPlayerService, useValue: { position } }] });
        fixture = TestBed.createComponent(SoundStaffComponent);
    });

    it('draws the sound as sheet music into its own element, hidden from screen readers', async () => {
        const render = await draw(BEEP);
        const drawing = (fixture.nativeElement as HTMLElement).querySelector('.drawing');

        expect(render.target).toBe(drawing);
        expect(render.notation).toBe(soundNotation(BEEP).abc);
        expect(drawing?.getAttribute('aria-hidden')).toBe('true');
        expect(render.options).toEqual(
            expect.objectContaining({ responsive: 'resize', foregroundColor: 'currentColor', add_classes: true })
        );
    });

    it('draws again when the blocks change', async () => {
        await draw(BEEP);
        const render = await draw(TUNE, undefined, 2);

        expect(render.notation).toBe(soundNotation(TUNE).abc);
    });

    it('packs a compact staff tight, and fits a full and an editor staff to the width, the editor larger', async () => {
        const compact = await draw(BEEP);
        expect((fixture.nativeElement as HTMLElement).dataset['size']).toBe('compact');

        const full = await draw(BEEP, 'full', 2);
        expect((fixture.nativeElement as HTMLElement).dataset['size']).toBe('full');

        const editor = await draw(BEEP, 'editor', 3);

        expect(compact.options['staffwidth']).toBe(1);
        expect(full.options['staffwidth']).toBe(400);
        expect(editor.options['staffwidth']).toBeCloseTo(266.67);
        expect([compact, full, editor].map((render) => render.options['paddingtop'])).toEqual([0, 0, 0]);
    });

    it('stretches the staff lines of a full and an editor staff to the end of the width', async () => {
        const full = await draw(TUNE, 'full');

        expect(full.options['format']).toEqual({ stretchlast: 1 });
    });

    it('draws a compact staff again, stretched to fill its slot, when the notes leave room', async () => {
        abc.renderAbc.mockImplementation((target: HTMLElement) => {
            Object.defineProperty(target, 'clientWidth', { configurable: true, value: 112 });
            Object.defineProperty(target, 'clientHeight', { configurable: true, value: 32 });
            drawStaffLines(target);
        });
        fixture.componentRef.setInput('blocks', BEEP);
        fixture.detectChanges();
        await fixture.whenStable();
        await vi.waitFor(() => expect(abc.renderAbc).toHaveBeenCalledTimes(2));

        const [first, second] = renders();
        expect(first.options['staffwidth']).toBe(1);
        expect(second.options['staffwidth']).toBe(238);
        expect(second.options['format']).toEqual({ stretchlast: 1 });
    });

    it('cuts the drawing to the staff with room above and below, and drops the sizing the library set', async () => {
        abc.renderAbc.mockImplementation((target: HTMLElement) => drawStaffLines(target));
        const render = await draw(BEEP);
        const svg = render.target.querySelector('svg');

        expect(render.target.getAttribute('style')).toBeNull();
        expect(svg?.getAttribute('style')).toBeNull();
        expect(svg?.getAttribute('viewBox')).toBe('0 20 120 68');
    });

    it('cuts the drawing the same when the library draws the staff lines as lines, as it does in Firefox', async () => {
        abc.renderAbc.mockImplementation((target: HTMLElement) => drawStaffLines(target, 'line'));
        const render = await draw(BEEP);
        const svg = render.target.querySelector('svg');

        expect(render.target.getAttribute('style')).toBeNull();
        expect(svg?.getAttribute('style')).toBeNull();
        expect(svg?.getAttribute('viewBox')).toBe('0 20 120 68');
    });

    describe('while its sound plays', () => {
        const STACCATO: Array<SoundBlock> = [
            { kind: 'beep', ms: 100, hz: 2093 },
            { kind: 'pause', ms: 300 },
            { kind: 'slide', ms: 200, hz: 2093, toHz: 3136 }
        ];
        const DRAWN = [
            { key: 'note', tag: 'g', attributes: 'class="abcjs-note abcjs-n0"', x: 0, width: 10 },
            { key: 'rest', tag: 'g', attributes: 'class="abcjs-rest abcjs-n1"', x: 20, width: 10 },
            { key: 'beam', tag: 'path', attributes: 'class="abcjs-beam-elem"', x: 5, width: 7 },
            {
                key: 'tie',
                tag: 'path',
                attributes: 'data-name="tie" class="abcjs-tie abcjs-start-m0-n0"',
                x: 30,
                width: 9
            },
            { key: 'slide', tag: 'g', attributes: 'class="abcjs-note abcjs-n2"', x: 40, width: 10 },
            { key: 'slide end', tag: 'g', attributes: 'class="abcjs-note abcjs-n3"', x: 70, width: 10 },
            { key: 'glissando', tag: 'path', attributes: 'data-name="glissando"', x: 52, width: 16 }
        ];

        const lit = async (now?: PlayPosition): Promise<Array<string>> => {
            position.set(now);
            fixture.detectChanges();
            await fixture.whenStable();
            const drawing = (fixture.nativeElement as HTMLElement).querySelector('.drawing');

            return Array.from(
                drawing?.querySelectorAll('.sounding') ?? [],
                (drawn) => drawn.getAttribute('data-key') ?? ''
            );
        };

        beforeEach(async () => {
            abc.renderAbc.mockImplementation((target: HTMLElement) => {
                const elements = DRAWN.map(
                    ({ key, tag, attributes }) => `<${tag} data-key="${key}" ${attributes}></${tag}>`
                );
                target.innerHTML = `<svg>${elements.join('')}</svg>`;
                DRAWN.forEach(({ key, x, width }) => {
                    Object.assign(target.querySelector(`[data-key="${key}"]`) ?? {}, { getBBox: () => ({ x, width }) });
                });
            });
            await draw(STACCATO);
        });

        it('lights a note while it sounds, with its beam and tie, and a rest where it is written', async () => {
            expect(await lit({ blocks: STACCATO, ms: 50 })).toEqual(['note', 'beam', 'tie']);
            expect(await lit({ blocks: STACCATO, ms: 120 })).toEqual([]);
            expect(await lit({ blocks: STACCATO, ms: 250 })).toEqual(['rest']);
            expect(await lit({ blocks: STACCATO, ms: 600 })).toEqual([]);
        });

        it('lights both notes of a slide with the glissando line between them', async () => {
            expect(await lit({ blocks: STACCATO, ms: 450 })).toEqual(['slide', 'slide end', 'glissando']);
        });

        it('lights a note shortly before it sounds, so it can fade in', async () => {
            expect(await lit({ blocks: STACCATO, ms: 130 })).toEqual([]);
            expect(await lit({ blocks: STACCATO, ms: 145 })).toEqual(['rest']);
        });

        it('lights nothing on a staff of another sound, or when nothing plays', async () => {
            expect(await lit({ blocks: [...STACCATO], ms: 50 })).toEqual([]);
            expect(await lit(undefined)).toEqual([]);
        });
    });
});
