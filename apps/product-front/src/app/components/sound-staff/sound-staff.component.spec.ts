import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SoundBlock } from '@barcodescanner/shared';

import { PlayingBlock, SoundPlayerService } from '../../services/sound-player.service';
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
    let playing: ReturnType<typeof signal<PlayingBlock | undefined>>;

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

    const drawStaffLines = (target: HTMLElement): void => {
        target.setAttribute('style', 'padding-bottom: 56%');
        target.innerHTML = `<svg viewBox="0 0 120 90" style="position: absolute"><g class="abcjs-staff">${'<path></path>'.repeat(5)}</g></svg>`;
        target.querySelectorAll('path').forEach((line, index) => {
            Object.assign(line, { getBBox: () => ({ y: 40 + index * 8 }) });
        });
    };

    beforeEach(() => {
        abc.renderAbc.mockReset();
        playing = signal<PlayingBlock | undefined>(undefined);
        TestBed.configureTestingModule({ providers: [{ provide: SoundPlayerService, useValue: { playing } }] });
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
        abc.renderAbc.mockImplementation(drawStaffLines);
        const render = await draw(BEEP);
        const svg = render.target.querySelector('svg');

        expect(render.target.getAttribute('style')).toBeNull();
        expect(svg?.getAttribute('style')).toBeNull();
        expect(svg?.getAttribute('viewBox')).toBe('0 20 120 68');
    });

    it('lights the notes of the block that plays, and only on a staff of the sound that plays', async () => {
        abc.renderAbc.mockImplementation((target: HTMLElement) => {
            target.innerHTML = `<svg>${[0, 1, 2].map((note) => `<g class="abcjs-note abcjs-n${note}"></g>`).join('')}</svg>`;
        });
        const render = await draw(TUNE);
        const lit = async (now?: PlayingBlock): Promise<Array<string>> => {
            playing.set(now);
            fixture.detectChanges();
            await fixture.whenStable();

            return Array.from(render.target.querySelectorAll('.sounding'), (note) => note.getAttribute('class') ?? '');
        };

        expect(await lit({ blocks: TUNE, index: 0 })).toEqual(['abcjs-note abcjs-n0 sounding']);
        expect(await lit({ blocks: TUNE, index: 1 })).toEqual([]);
        expect(await lit({ blocks: TUNE, index: 2 })).toEqual(['abcjs-note abcjs-n1 sounding']);
        expect(await lit({ blocks: [...TUNE], index: 2 })).toEqual([]);
        expect(await lit(undefined)).toEqual([]);
    });
});
