import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { click, texts } from '../../../testing/fakes';
import { DisclosureComponent } from './disclosure.component';

@Component({
    standalone: true,
    imports: [DisclosureComponent],
    template: `<app-disclosure buttonClass="gap-2 p-3" [(open)]="open"><span>Zuivel</span></app-disclosure>
        @if (open()) {
            <p class="body">Melk</p>
        }`
})
class HostComponent {
    public readonly open = signal(false);
}

describe('DisclosureComponent', () => {
    it('is a button with its header and a chevron that opens and closes what lies under it', async () => {
        const fixture = TestBed.createComponent(HostComponent);
        const page = fixture.nativeElement as HTMLElement;
        const button = (): HTMLButtonElement => page.querySelector('button') as HTMLButtonElement;
        await fixture.whenStable();

        expect(Array.from(button().classList)).toEqual(['disclosure', 'gap-2', 'p-3']);
        expect(texts(page, 'button')).toEqual(['Zuivelexpand_more']);
        expect(button().getAttribute('aria-expanded')).toBe('false');
        expect(page.querySelector('.body')).toBeNull();

        click(page, 'button');
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(true);
        expect(texts(page, 'button')).toEqual(['Zuivelexpand_less']);
        expect(button().getAttribute('aria-expanded')).toBe('true');
        expect(texts(page, '.body')).toEqual(['Melk']);

        click(page, 'button');
        await fixture.whenStable();
        expect(page.querySelector('.body')).toBeNull();
    });
});
