import { ComponentFixture, TestBed } from '@angular/core/testing';

import { click } from '../../../testing/fakes';
import { TranslateTesting } from '../../../testing/translate';
import { ApiService } from '../../services/api.service';
import { SoundPlayerService } from '../../services/sound-player.service';
import { PlayTargetComponent } from './play-target.component';

describe('PlayTargetComponent', () => {
    let fixture: ComponentFixture<PlayTargetComponent>;
    let page: HTMLElement;
    let player: SoundPlayerService;

    const settle = async (): Promise<void> => {
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
    };
    const buttons = (): Array<HTMLButtonElement> => Array.from(page.querySelectorAll('.segment'));

    beforeEach(async () => {
        localStorage.removeItem('soundTarget');
        localStorage.removeItem('soundVolume');
        TestBed.configureTestingModule({
            imports: [PlayTargetComponent, TranslateTesting],
            providers: [{ provide: ApiService, useValue: {} }]
        });
        fixture = TestBed.createComponent(PlayTargetComponent);
        page = fixture.nativeElement as HTMLElement;
        player = TestBed.inject(SoundPlayerService);
        await settle();
    });

    it('offers the scanner and this device as icon buttons, with the scanner chosen', () => {
        expect(buttons().map((button) => button.getAttribute('aria-label'))).toEqual([
            'sound.playOn.scanner',
            'sound.playOn.device'
        ]);
        expect(buttons().map((button) => button.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
        expect(page.querySelector('.segments.wide')).toBeNull();
        expect(page.querySelector('.volume')).toBeNull();
    });

    it('switches to this device, and a second tap on it opens the volume, which it remembers', async () => {
        click(page, '.segment', 1);
        await settle();
        expect(player.target()).toBe('device');
        expect(page.querySelector('.volume')).toBeNull();
        expect(buttons()[1].getAttribute('aria-expanded')).toBe('false');

        click(page, '.segment', 1);
        await settle();
        const slider = page.querySelector('.volume input') as HTMLInputElement;
        expect(buttons()[1].getAttribute('aria-expanded')).toBe('true');
        expect(slider.value).toBe('50');

        slider.value = '80';
        slider.dispatchEvent(new Event('input'));
        expect(player.volume()).toBe(80);
        expect(localStorage.getItem('soundVolume')).toBe('80');
    });

    it('closes the volume on a tap elsewhere, on Escape, and when switching back to the scanner', async () => {
        player.useTarget('device');
        click(page, '.segment', 1);
        await settle();

        document.body.click();
        await settle();
        expect(page.querySelector('.volume')).toBeNull();

        click(page, '.segment', 1);
        await settle();
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await settle();
        expect(page.querySelector('.volume')).toBeNull();

        click(page, '.segment', 1);
        await settle();
        click(page, '.segment', 0);
        await settle();
        expect(page.querySelector('.volume')).toBeNull();
        expect(player.target()).toBe('scanner');
    });
});
