import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { SoundBlock } from '@barcodescanner/shared';

import { click, texts } from '../../../testing/fakes';
import { TranslateTesting } from '../../../testing/translate';
import { FeedbackSettings } from '../../models';
import { ApiService } from '../../services/api.service';
import { SoundPlayerService } from '../../services/sound-player.service';
import { SoundSettingsComponent } from './sound-settings.component';

vi.mock('abcjs', () => ({ default: { renderAbc: vi.fn() } }));

const beep: Array<SoundBlock> = [{ kind: 'beep', ms: 80, hz: 2093 }];
const SETTINGS: FeedbackSettings = {
    events: [
        { event: 'added', soundId: 'beep', steps: [] },
        { event: 'ignored', soundId: 'none', steps: [] },
        { event: 'started', soundId: 'random', steps: [] }
    ],
    sounds: [
        { id: 'beep', tune: false, blocks: beep, steps: [] },
        {
            id: 'a1b2c3d4',
            name: 'Fanfare',
            tune: true,
            blocks: [{ kind: 'trill', ms: 500, rate: 12, hz: 2093 }],
            steps: []
        }
    ]
};

describe('SoundSettingsComponent', () => {
    let fixture: ComponentFixture<SoundSettingsComponent>;
    let page: HTMLElement;
    const api = {
        getFeedbackSettings: vi.fn(),
        setFeedbackSound: vi.fn(),
        testSound: vi.fn(() => of(undefined)),
        testSoundBlocks: vi.fn(() => of(undefined)),
        createSound: vi.fn(),
        changeSound: vi.fn(),
        deleteSound: vi.fn()
    };

    const settle = async (): Promise<void> => {
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    };

    const sizes = (selector: string): Array<string | undefined> =>
        Array.from(page.querySelectorAll<HTMLElement>(selector), (staff) => staff.dataset['size']);

    const openTab = async (index: number): Promise<void> => {
        click(page, '.tabs [role="tab"]', index);
        await settle();
    };

    beforeEach(async () => {
        vi.clearAllMocks();
        localStorage.removeItem('soundTarget');
        api.getFeedbackSettings.mockReturnValue(of(SETTINGS));
        api.setFeedbackSound.mockImplementation((event: string, soundId: string) =>
            of({ ...SETTINGS, events: SETTINGS.events.map((row) => (row.event === event ? { ...row, soundId } : row)) })
        );
        TestBed.configureTestingModule({
            imports: [SoundSettingsComponent, TranslateTesting],
            providers: [{ provide: ApiService, useValue: api }]
        });
        fixture = TestBed.createComponent(SoundSettingsComponent);
        page = fixture.nativeElement as HTMLElement;
        await settle();
    });

    it('shows each event with its sound and a small staff, and the sounds in a noises and a tunes tab', async () => {
        expect(texts(page, '.row.event .text-xs')).toEqual([
            'sound.event.added',
            'sound.event.ignored',
            'sound.event.started'
        ]);
        expect(texts(page, '.row.event .font-semibold')).toEqual(['sound.name.beep', 'sound.none', 'sound.random']);
        expect(sizes('.row.event app-sound-staff')).toEqual(['compact']);
        expect(texts(page, '.tabs [role="tab"]')).toEqual(['sound.noises (1)', 'sound.tunes (1)']);
        expect(page.querySelector('.tabs [aria-selected="true"]')?.textContent?.trim()).toBe('sound.noises (1)');
        expect(texts(page, '.row.preset .font-semibold')).toEqual(['sound.name.beep']);

        await openTab(1);
        expect(texts(page, '.row.preset .font-semibold')).toEqual(['Fanfare']);
        expect(page.querySelector('.tabs [aria-selected="true"]')?.textContent?.trim()).toBe('sound.tunes (1)');
    });

    it('shows a noise with a small staff in its row, and a tune with a full-width staff below its name and buttons', async () => {
        expect(sizes('.row.preset app-sound-staff')).toEqual(['compact']);
        expect(page.querySelector('.row.preset app-sound-staff')?.nextElementSibling?.matches('button')).toBe(true);

        await openTab(1);
        const row = page.querySelector('.row.preset.tune');

        expect(sizes('.row.preset app-sound-staff')).toEqual(['full']);
        expect(row?.lastElementChild?.matches('app-sound-staff.below')).toBe(true);
        expect(row?.querySelectorAll(':scope > button').length).toBe(2);
    });

    it('shows the noises in the popup with a small staff and the tunes with a full-width staff below the name', async () => {
        click(page, '.row.event button.pick', 0);
        await settle();
        const options = Array.from(page.querySelectorAll('app-sheet .row.option'));

        expect(sizes('app-sheet .row.option app-sound-staff')).toEqual(['compact', 'full']);
        expect(options[2].querySelector('app-sound-staff')?.nextElementSibling?.matches('.check')).toBe(true);
        expect(options[3].classList).toContain('tune');
        expect(options[3].lastElementChild?.matches('app-sound-staff.below')).toBe(true);
    });

    it('marks the sounds that are a tune in the list', async () => {
        expect(page.querySelector('.row.preset .tune-mark')).toBeNull();

        await openTab(1);
        expect(page.querySelector('.row.preset .tune-mark')?.getAttribute('aria-hidden')).toBe('true');
    });

    it('plays the sound chosen for an event, and has nothing to play for "no sound" or "random tune"', () => {
        const play = Array.from(
            page.querySelectorAll('.row.event button[aria-label="sound.play"]')
        ) as Array<HTMLButtonElement>;
        expect(play.map((button) => button.disabled)).toEqual([false, true, true]);

        play[0].click();

        expect(api.testSound).toHaveBeenCalledWith('beep');
    });

    it('plays a sound from the list on request', async () => {
        await openTab(1);
        click(page, '.row.preset button[aria-label="sound.play"]', 0);

        expect(api.testSound).toHaveBeenCalledWith('a1b2c3d4');
    });

    it('picks another sound for an event in a popup, saves it and plays it, and marks the current one', async () => {
        click(page, '.row.event button.pick', 1);
        await settle();
        expect(texts(page, 'app-sheet .page-title')).toEqual(['sound.choose']);
        expect(texts(page, 'app-sheet .row.chosen .font-semibold')).toEqual(['sound.none']);
        expect(page.querySelectorAll('app-sheet .row.option .check').length).toBe(4);
        expect(page.querySelectorAll('app-sheet .row.option .check:not(.invisible)').length).toBe(1);

        click(page, 'app-sheet .row.option', 3);
        await settle();

        expect(api.setFeedbackSound).toHaveBeenCalledWith('ignored', 'a1b2c3d4');
        expect(api.testSound).toHaveBeenCalledWith('a1b2c3d4');
        expect(page.querySelector('app-sheet')).toBeNull();
        expect(texts(page, '.row.event .font-semibold')[1]).toBe('Fanfare');
    });

    it('saves "no sound" without playing', async () => {
        click(page, '.row.event button.pick', 0);
        await settle();
        click(page, 'app-sheet .row.option', 0);
        await settle();

        expect(api.setFeedbackSound).toHaveBeenCalledWith('added', 'none');
        expect(api.testSound).not.toHaveBeenCalled();
    });

    it('offers "random tune" right after "no sound", and saves it without playing', async () => {
        click(page, '.row.event button.pick', 0);
        await settle();
        expect(texts(page, 'app-sheet .row.option .font-semibold')).toEqual([
            'sound.none',
            'sound.random',
            'sound.name.beep',
            'Fanfare'
        ]);

        click(page, 'app-sheet .row.option', 1);
        await settle();

        expect(api.setFeedbackSound).toHaveBeenCalledWith('added', 'random');
        expect(api.testSound).not.toHaveBeenCalled();
        expect(texts(page, '.row.event .font-semibold')[0]).toBe('sound.random');
        expect(page.querySelectorAll('.row.event app-sound-staff').length).toBe(0);
    });

    it('lists the sounds in the popup first and the tunes after them, each under its heading', async () => {
        api.getFeedbackSettings.mockReturnValue(
            of({
                ...SETTINGS,
                sounds: [SETTINGS.sounds[1], SETTINGS.sounds[0], { id: 'chirp', tune: false, blocks: beep, steps: [] }]
            })
        );
        fixture = TestBed.createComponent(SoundSettingsComponent);
        page = fixture.nativeElement as HTMLElement;
        await settle();
        click(page, '.row.event button.pick', 0);
        await settle();

        expect(texts(page, 'app-sheet .group')).toEqual(['sound.noises', 'sound.tunes']);
        expect(texts(page, 'app-sheet .row.option .font-semibold')).toEqual([
            'sound.none',
            'sound.random',
            'sound.name.beep',
            'sound.name.chirp',
            'Fanfare'
        ]);
    });

    it('shows the events and the sounds in cards of their own, with the button for a new sound between them, and no intro', () => {
        const cards = Array.from(page.querySelectorAll(':scope > .card'));

        expect(cards.length).toBe(2);
        expect(cards[0].querySelector('.row.event')).not.toBeNull();
        expect(cards[1].querySelector('.tabs')).not.toBeNull();
        expect(cards[0].nextElementSibling?.matches('button.new')).toBe(true);
        expect(page.textContent).not.toContain('sound.intro');
    });

    it('plays a sound through the player, so it plays where the toggle on the page points', () => {
        const player = TestBed.inject(SoundPlayerService);
        const playSound = vi.spyOn(player, 'playSound').mockImplementation(() => undefined);
        click(page, '.row.event button[aria-label="sound.play"]', 0);

        expect(playSound).toHaveBeenCalledWith(SETTINGS.sounds[0]);
    });

    it('marks "random tune" as the choice of an event set to it', async () => {
        click(page, '.row.event button.pick', 2);
        await settle();

        expect(texts(page, 'app-sheet .row.chosen .font-semibold')).toEqual(['sound.random']);
    });

    it('makes a new sound from the popup of an event and gives it to that event', async () => {
        const created: FeedbackSettings = {
            ...SETTINGS,
            sounds: [...SETTINGS.sounds, { id: 'new12345', name: 'Toeter', tune: false, blocks: beep, steps: [] }]
        };
        api.createSound.mockReturnValue(of(created));
        click(page, '.row.event button.pick', 0);
        await settle();
        click(page, 'app-sheet button.new');
        await settle();

        const name = page.querySelector('#sound-name') as HTMLInputElement;
        name.value = 'Toeter';
        name.dispatchEvent(new Event('input'));
        await settle();
        click(page, 'app-sound-editor button.save');
        await settle();

        expect(api.createSound).toHaveBeenCalledWith('Toeter', [{ kind: 'beep', ms: 100, hz: 2093 }], false);
        expect(api.setFeedbackSound).toHaveBeenCalledWith('added', 'new12345');
        expect(page.querySelector('app-sound-editor')).toBeNull();
    });

    it('opens a preset for editing, and knows whether it is in use', async () => {
        click(page, '.row.preset button[aria-label="sound.edit"]', 0);
        await settle();

        expect((page.querySelector('#sound-name') as HTMLInputElement).value).toBe('sound.name.beep');
        expect(page.querySelector('app-sound-editor button.danger')?.getAttribute('title')).toBe('sound.inUse');
    });

    it('does not count a tune as in use because an event plays a random tune', async () => {
        await openTab(1);
        click(page, '.row.preset button[aria-label="sound.edit"]', 0);
        await settle();

        expect((page.querySelector('app-sound-editor button.danger') as HTMLButtonElement).disabled).toBe(false);
    });

    it('opens the editor on the copy after saving a sound as new', async () => {
        const copied: FeedbackSettings = {
            ...SETTINGS,
            sounds: [...SETTINGS.sounds, { id: 'copy1234', name: 'Fanfare 2', tune: true, blocks: beep, steps: [] }]
        };
        api.createSound.mockReturnValue(of(copied));
        await openTab(1);
        click(page, '.row.preset button[aria-label="sound.edit"]', 0);
        await settle();
        click(page, 'app-sound-editor button.save-new');
        await settle();

        expect(page.querySelector('app-sound-editor')).not.toBeNull();
        expect((page.querySelector('#sound-name') as HTMLInputElement).value).toBe('Fanfare 2');
        expect(api.createSound).toHaveBeenCalledWith(
            'Fanfare sound.copySuffix',
            [{ kind: 'trill', ms: 500, rate: 12, hz: 2093 }],
            true
        );
        expect(texts(page, '.row.preset .font-semibold')).toEqual(['Fanfare', 'Fanfare 2']);
    });
});
