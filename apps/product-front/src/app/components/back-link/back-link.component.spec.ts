import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { texts } from '../../../testing/fakes';
import { TranslateTesting } from '../../../testing/translate';
import { BackLinkComponent } from './back-link.component';

@Component({
    standalone: true,
    imports: [BackLinkComponent],
    template: '<div class="page"><app-back-link path="/system" label="nav.system" /></div>'
})
class HostComponent {}

describe('BackLinkComponent', () => {
    it('links back to the page above with an arrow and its name, as the sticky bar of the page', async () => {
        TestBed.configureTestingModule({ imports: [HostComponent, TranslateTesting], providers: [provideRouter([])] });
        const fixture = TestBed.createComponent(HostComponent);
        await fixture.whenStable();
        const page = fixture.nativeElement as HTMLElement;

        expect(page.querySelector('app-back-link')?.classList.contains('contents')).toBe(true);
        expect(page.querySelector('a.back-bar')?.getAttribute('href')).toBe('/system');
        expect(texts(page, 'a.back-bar')).toEqual(['arrow_back nav.system']);
    });
});
