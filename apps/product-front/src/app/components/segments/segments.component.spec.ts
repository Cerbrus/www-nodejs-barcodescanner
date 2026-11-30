import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { click, texts } from '../../../testing/fakes';
import { TranslateTesting } from '../../../testing/translate';
import { Segment, SegmentsComponent } from './segments.component';

type Look = 'auto' | 'light' | 'dark';

const LOOKS: ReadonlyArray<Segment<Look>> = [
    { value: 'auto', label: 'theme.auto', shortLabel: 'theme.autoShort', icon: 'brightness_auto' },
    { value: 'light', label: 'theme.light', icon: 'light_mode', expanded: false },
    { value: 'dark', label: 'theme.dark', text: '🌙' }
];

@Component({
    standalone: true,
    imports: [SegmentsComponent],
    template: `<app-segments
        [options]="looks"
        [labels]="labels()"
        [wide]="wide()"
        [(value)]="look"
        (picked)="picks.push($event)"
    />`
})
class HostComponent {
    public readonly looks = LOOKS;
    public readonly look = signal<Look>('auto');
    public readonly labels = signal<'hidden' | 'shown' | 'chosen'>('hidden');
    public readonly wide = signal(false);
    public readonly picks: Array<Look> = [];
}

describe('SegmentsComponent', () => {
    const render = async (change: (host: HostComponent) => void = () => undefined) => {
        TestBed.configureTestingModule({ imports: [HostComponent, TranslateTesting] });
        const fixture = TestBed.createComponent(HostComponent);
        change(fixture.componentInstance);
        await fixture.whenStable();

        return { fixture, host: fixture.componentInstance, page: fixture.nativeElement as HTMLElement };
    };
    const attribute = (page: HTMLElement, name: string): Array<string | null> =>
        Array.from(page.querySelectorAll('button'), (button) => button.getAttribute(name));

    it('says which option is chosen, names the icons, and takes a tap as the new choice', async () => {
        const { fixture, host, page } = await render();

        expect(page.querySelector('app-segments')?.className).toBe('segments');
        expect(texts(page, 'button')).toEqual(['brightness_auto', 'light_mode', '🌙']);
        expect(attribute(page, 'aria-pressed')).toEqual(['true', 'false', 'false']);
        expect(attribute(page, 'aria-label')).toEqual(['theme.auto', 'theme.light', 'theme.dark']);
        expect(attribute(page, 'title')).toEqual(['theme.auto', 'theme.light', 'theme.dark']);
        expect(attribute(page, 'aria-expanded')).toEqual([null, 'false', null]);

        click(page, 'button', 2);
        click(page, 'button', 2);
        await fixture.whenStable();

        expect(host.look()).toBe('dark');
        expect(host.picks).toEqual(['dark', 'dark']);
        expect(texts(page, '.segment.chosen')).toEqual(['🌙']);
    });

    it('writes every label out, or only the short one of the chosen option', async () => {
        const shown = await render((host) => {
            host.labels.set('shown');
            host.wide.set(true);
        });
        expect(texts(shown.page, 'button')).toEqual([
            'brightness_auto theme.auto',
            'light_mode theme.light',
            '🌙 theme.dark'
        ]);
        expect(attribute(shown.page, 'aria-label')).toEqual([null, null, null]);
        expect(shown.page.querySelector('app-segments')?.classList.contains('wide')).toBe(true);
        TestBed.resetTestingModule();

        const chosen = await render((host) => host.labels.set('chosen'));
        expect(texts(chosen.page, 'button')).toEqual(['brightness_auto theme.autoShort', 'light_mode', '🌙']);
        expect(attribute(chosen.page, 'title')).toEqual([null, null, null]);
    });
});
