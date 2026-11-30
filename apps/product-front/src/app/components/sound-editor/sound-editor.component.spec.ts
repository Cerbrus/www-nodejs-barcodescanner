import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';

import { Sound } from '@barcodescanner/shared';

import { click, texts, type } from '../../../testing/fakes';
import { TranslateTesting } from '../../../testing/translate';
import { FeedbackSettings } from '../../models';
import { ApiService } from '../../services/api.service';
import { soundNotation } from '../../sound-notation';
import { SoundEditorComponent, SoundSaved } from './sound-editor.component';

const abc = vi.hoisted(() => ({ renderAbc: vi.fn() }));

vi.mock('abcjs', () => ({ default: abc }));

const DOUBLE: Sound = {
    id: 'double',
    tune: false,
    blocks: [
        { kind: 'beep', ms: 60, hz: 2093 },
        { kind: 'pause', ms: 70 },
        { kind: 'beep', ms: 60, hz: 2093 }
    ],
    steps: []
};
const SETTINGS: FeedbackSettings = {
    events: [],
    sounds: [{ id: 'made1234', name: 'Nieuw', tune: false, blocks: [], steps: [] }]
};

describe('SoundEditorComponent', () => {
    let fixture: ComponentFixture<SoundEditorComponent>;
    let page: HTMLElement;
    const saved: Array<SoundSaved> = [];
    const api = {
        testSoundBlocks: vi.fn(() => of(undefined)),
        createSound: vi.fn(() => of(SETTINGS)),
        changeSound: vi.fn(() => of(SETTINGS)),
        deleteSound: vi.fn(() => of(SETTINGS))
    };

    const settle = async (): Promise<void> => {
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    };
    const open = async (sound?: Sound, shownName = '', inUse = false): Promise<void> => {
        fixture = TestBed.createComponent(SoundEditorComponent);
        fixture.componentRef.setInput('sound', sound);
        fixture.componentRef.setInput('shownName', shownName);
        fixture.componentRef.setInput('inUse', inUse);
        fixture.componentInstance.saved.subscribe((event) => saved.push(event));
        page = fixture.nativeElement as HTMLElement;
        await settle();
    };
    const slide = async (index: number, value: number): Promise<void> => {
        const slider = page.querySelectorAll('input[type=range]')[index] as HTMLInputElement;
        slider.value = String(value);
        slider.dispatchEvent(new Event('input'));
        await settle();
    };
    const button = (selector: string): HTMLButtonElement => page.querySelector(selector) as HTMLButtonElement;
    const chooseKind = async (index: number, kind: string): Promise<void> => {
        const select = page.querySelectorAll('.block select')[index] as HTMLSelectElement;
        select.value = kind;
        select.dispatchEvent(new Event('change'));
        await settle();
    };
    const played = (): unknown => {
        click(page, 'button.play');

        return api.testSoundBlocks.mock.lastCall;
    };

    beforeEach(() => {
        vi.clearAllMocks();
        saved.length = 0;
        TestBed.configureTestingModule({
            imports: [SoundEditorComponent, TranslateTesting],
            providers: [{ provide: ApiService, useValue: api }]
        });
    });

    it('shows the blocks of a preset with their kind, duration and the total', async () => {
        await open(DOUBLE, 'Twee tikken');

        expect((page.querySelector('#sound-name') as HTMLInputElement).value).toBe('Twee tikken');
        expect(
            Array.from(page.querySelectorAll('.block select'), (select) => (select as HTMLSelectElement).value)
        ).toEqual(['beep', 'pause', 'beep']);
        expect(page.querySelectorAll('input[type=range]').length).toBe(5);
        expect(texts(page, 'span.text-xs')).toEqual(['sound.total']);
    });

    it('shows the sound as a large staff that follows the blocks', async () => {
        await open(DOUBLE, 'Twee tikken');
        const staff = page.querySelector<HTMLElement>('app-sound-staff');
        await vi.waitFor(() => expect(abc.renderAbc.mock.lastCall?.[1]).toBe(soundNotation(DOUBLE.blocks).abc));

        click(page, 'button.add', 3);
        await settle();

        expect(staff?.dataset['size']).toBe('editor');
        await vi.waitFor(() =>
            expect(abc.renderAbc.mock.lastCall?.[1]).toBe(
                soundNotation([...DOUBLE.blocks, { kind: 'buzz', ms: 300, hz: 2093 }]).abc
            )
        );
    });

    it('changes, adds, moves and removes blocks, in steps of duration, with a speed only for trills', async () => {
        await open(DOUBLE, 'Twee tikken');
        await slide(0, 14);
        await chooseKind(2, 'trill');
        expect(page.querySelectorAll('input[type=range]').length).toBe(6);
        await slide(5, 30);

        click(page, 'button.add', 3);
        await settle();
        click(page, 'button[aria-label="sound.moveUp"]', 3);
        await settle();
        click(page, 'button[aria-label="sound.remove"]', 1);
        await settle();
        click(page, 'button.play');

        expect(api.testSoundBlocks).toHaveBeenCalledWith([
            { kind: 'beep', ms: 200, hz: 2093 },
            { kind: 'buzz', ms: 300, hz: 2093 },
            { kind: 'trill', ms: 60, rate: 30, hz: 2093 }
        ]);
    });

    it('gives a beep, a trill, a buzz and a slide a note, shown with its name and hertz, and a slide an end note', async () => {
        const translate = TestBed.inject(TranslateService);
        translate.setTranslation('en', { sound: { pitch: '{{note}} {{hz}}', pitchTo: 'to {{note}} {{hz}}' } });
        translate.use('en');
        await open(DOUBLE, 'Twee tikken');

        expect(page.querySelectorAll('.block')[1].querySelector('.pitch')).toBeNull();
        expect((page.querySelector('.pitch input') as HTMLInputElement).value).toBe('12');
        expect(texts(page, '.pitch span')).toEqual(['C7 2093', 'C7 2093']);
        expect(page.querySelector('.pitch input')?.getAttribute('aria-label')).toBe('sound.pitchLabel');

        await slide(1, 23);
        expect(texts(page, '.pitch span')).toEqual(['B7 3951', 'C7 2093']);

        click(page, 'button.add', 4);
        await settle();
        expect(page.querySelectorAll('.block')[3].querySelectorAll('input[type=range]').length).toBe(3);
        expect(texts(page, '.pitch-to span')).toEqual(['to G7 3136']);
        expect(page.querySelector('.pitch-to input')?.getAttribute('aria-label')).toBe('sound.pitchToLabel');

        const end = page.querySelector('.pitch-to input') as HTMLInputElement;
        end.value = '0';
        end.dispatchEvent(new Event('input'));
        await settle();

        expect(played()).toEqual([
            [
                { kind: 'beep', ms: 60, hz: 3951 },
                { kind: 'pause', ms: 70 },
                { kind: 'beep', ms: 60, hz: 2093 },
                { kind: 'slide', ms: 200, hz: 2093, toHz: 1047 }
            ]
        ]);
    });

    it('keeps the duration when the kind changes, and the note between kinds that have one', async () => {
        await open(DOUBLE, 'Twee tikken');
        await slide(1, 19);

        await chooseKind(0, 'trill');
        expect(played()).toEqual([[{ kind: 'trill', ms: 60, rate: 20, hz: 3136 }, ...DOUBLE.blocks.slice(1)]]);

        await chooseKind(0, 'slide');
        expect(played()).toEqual([[{ kind: 'slide', ms: 60, hz: 3136, toHz: 2093 }, ...DOUBLE.blocks.slice(1)]]);

        await chooseKind(0, 'beep');
        expect(played()).toEqual([[{ kind: 'beep', ms: 60, hz: 3136 }, ...DOUBLE.blocks.slice(1)]]);

        await chooseKind(0, 'buzz');
        expect(played()).toEqual([[{ kind: 'buzz', ms: 60, hz: 3136 }, ...DOUBLE.blocks.slice(1)]]);

        await chooseKind(0, 'slide');
        expect(played()).toEqual([[{ kind: 'slide', ms: 60, hz: 3136, toHz: 2093 }, ...DOUBLE.blocks.slice(1)]]);

        await chooseKind(0, 'pause');
        await chooseKind(0, 'slide');
        expect(played()).toEqual([[{ kind: 'slide', ms: 60, hz: 2093, toHz: 3136 }, ...DOUBLE.blocks.slice(1)]]);

        await chooseKind(0, 'pause');
        expect(played()).toEqual([[{ kind: 'pause', ms: 60 }, ...DOUBLE.blocks.slice(1)]]);
    });

    it('refuses a slide that starts and ends on the same note, and takes a slide alone as a sound', async () => {
        await open(
            { id: 'glide', tune: false, blocks: [{ kind: 'slide', ms: 200, hz: 2093, toHz: 3136 }], steps: [] },
            'Glijder'
        );
        expect(page.querySelector('p.problem')).toBeNull();
        expect(button('button.save').disabled).toBe(false);

        await slide(2, 12);

        expect(texts(page, 'p.problem')).toEqual(['sound.sameNotes']);
        expect(button('button.save').disabled).toBe(true);
        expect(button('button.play').disabled).toBe(true);
    });

    it('has a button to add each of the five kinds of block', async () => {
        await open();

        expect(texts(page, 'button.add')).toEqual([
            'sound.kind.beep',
            'sound.kind.pause',
            'sound.kind.trill',
            'sound.kind.buzz',
            'sound.kind.slide'
        ]);
    });

    it('takes a block of up to ten seconds, and refuses a sound that is longer or makes no sound, and says why', async () => {
        await open(DOUBLE, 'Twee tikken');
        await slide(0, 41);
        expect(texts(page, '.block .slider span')[0]).toBe('sound.duration');

        expect(texts(page, 'p.problem')).toEqual(['sound.tooLong']);
        expect(button('button.save').disabled).toBe(true);
        expect(button('button.play').disabled).toBe(true);

        await slide(0, 5);
        click(page, 'button[aria-label="sound.remove"]', 2);
        await settle();
        click(page, 'button[aria-label="sound.remove"]', 0);
        await settle();

        expect(texts(page, 'p.problem')).toEqual(['sound.needsSound']);
    });

    it('keeps the translated name of a starting preset unless it is changed', async () => {
        await open(DOUBLE, 'Twee tikken');
        click(page, 'button.save');
        await settle();
        type(page, '#sound-name', 'Dubbel');
        await settle();
        click(page, 'button.save');
        await settle();

        expect(api.changeSound.mock.calls).toEqual([
            ['double', undefined, DOUBLE.blocks, false],
            ['double', 'Dubbel', DOUBLE.blocks, false]
        ]);
        expect(saved[0]).toEqual({ settings: SETTINGS, soundId: undefined, copy: false });
    });

    it('saves a copy as a new sound and tells that it is a copy and which one was made', async () => {
        await open(DOUBLE, 'Twee tikken');
        click(page, 'button.save-new');
        await settle();

        expect(api.createSound).toHaveBeenCalledWith('Twee tikken sound.copySuffix', DOUBLE.blocks, false);
        expect([saved[0].soundId, saved[0].copy]).toEqual(['made1234', true]);
    });

    it('keeps a copy name within 40 characters', async () => {
        await open(DOUBLE, 'x'.repeat(40));
        click(page, 'button.save-new');
        await settle();

        expect(api.createSound).toHaveBeenCalledWith(`${'x'.repeat(23)} sound.copySuffix`, DOUBLE.blocks, false);
    });

    it('starts the tune toggle from the sound, and sends its state on save and on copy', async () => {
        await open({ ...DOUBLE, tune: true }, 'Twee tikken');
        const tune = button('button.tune');
        expect([tune.getAttribute('aria-label'), tune.getAttribute('aria-pressed')]).toEqual(['sound.tune', 'true']);

        click(page, 'button.save');
        await settle();
        click(page, 'button.tune');
        await settle();
        expect(tune.getAttribute('aria-pressed')).toBe('false');
        click(page, 'button.save');
        await settle();
        click(page, 'button.tune');
        await settle();
        click(page, 'button.save-new');
        await settle();

        expect(api.changeSound.mock.calls).toEqual([
            ['double', undefined, DOUBLE.blocks, true],
            ['double', undefined, DOUBLE.blocks, false]
        ]);
        expect(api.createSound).toHaveBeenCalledWith('Twee tikken sound.copySuffix', DOUBLE.blocks, true);
    });

    it('makes a new sound that is no tune unless the toggle is pressed', async () => {
        await open();
        expect(button('button.tune').getAttribute('aria-pressed')).toBe('false');
        type(page, '#sound-name', 'Toeter');
        click(page, 'button.tune');
        await settle();
        click(page, 'button.save');
        await settle();

        expect(api.createSound).toHaveBeenCalledWith('Toeter', [{ kind: 'beep', ms: 100, hz: 2093 }], true);
    });

    it('puts the cursor in the name, with the whole name selected, when asked to', async () => {
        fixture = TestBed.createComponent(SoundEditorComponent);
        fixture.componentRef.setInput('sound', DOUBLE);
        fixture.componentRef.setInput('shownName', 'Twee tikken (kopie)');
        fixture.componentRef.setInput('selectName', true);
        page = fixture.nativeElement as HTMLElement;
        document.body.appendChild(page);
        await settle();
        await settle();

        const name = page.querySelector('#sound-name') as HTMLInputElement;
        expect(document.activeElement).toBe(name);
        expect([name.selectionStart, name.selectionEnd]).toEqual([0, 'Twee tikken (kopie)'.length]);
        page.remove();
    });

    it('needs a name for a new sound, and has no copy or delete', async () => {
        await open();

        expect(button('button.save').disabled).toBe(true);
        expect(page.querySelector('button.save-new')).toBeNull();
        expect(page.querySelector('button.danger')).toBeNull();

        type(page, '#sound-name', 'Toeter');
        await settle();
        expect(button('button.save').disabled).toBe(false);
    });

    it('needs a name for an existing sound as well, to save it or to copy it', async () => {
        await open(DOUBLE, 'Twee tikken');
        type(page, '#sound-name', '  ');
        await settle();

        expect(button('button.save').disabled).toBe(true);
        expect(button('button.save-new').disabled).toBe(true);
    });

    it('deletes a sound that is not in use, and cannot delete one that is', async () => {
        await open(DOUBLE, 'Twee tikken', true);
        expect(button('button.danger').disabled).toBe(true);

        fixture.componentRef.setInput('inUse', false);
        await settle();
        click(page, 'button.danger');
        await settle();
        expect(api.deleteSound).not.toHaveBeenCalled();
        expect(texts(page, 'app-confirm p')).toEqual(['sound.deleteConfirm']);

        click(page, 'app-confirm button.danger');
        await settle();

        expect(api.deleteSound).toHaveBeenCalledWith('double');
        expect(saved.length).toBe(1);
    });
});
