import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { click, type } from '../../../testing/fakes';
import { TranslateTesting } from '../../../testing/translate';
import { Combobox, SearchFieldComponent } from './search-field.component';

@Component({
    standalone: true,
    imports: [SearchFieldComponent],
    template: `<app-search-field
        placeholder="Zoeken"
        [combobox]="combobox()"
        [(text)]="text"
        (fieldFocus)="events.push('focus')"
        (fieldKeydown)="events.push($event.key)"
    />`
})
class HostComponent {
    public readonly text = signal('');
    public readonly combobox = signal<Combobox | undefined>(undefined);
    public readonly events: Array<string> = [];
}

describe('SearchFieldComponent', () => {
    let host: HostComponent;
    let page: HTMLElement;
    const field = (): HTMLInputElement => page.querySelector('input') as HTMLInputElement;
    const settle = async (): Promise<void> => {
        TestBed.tick();
        await Promise.resolve();
    };

    beforeEach(async () => {
        TestBed.configureTestingModule({ imports: [HostComponent, TranslateTesting] });
        const fixture = TestBed.createComponent(HostComponent);
        host = fixture.componentInstance;
        page = fixture.nativeElement as HTMLElement;
        document.body.appendChild(page);
        await fixture.whenStable();
    });

    afterEach(() => page.remove());

    it('names the field by its placeholder and keeps the text in step both ways', async () => {
        expect(field().getAttribute('aria-label')).toBe('Zoeken');
        expect(field().getAttribute('role')).toBeNull();

        type(page, 'input', 'melk');
        expect(host.text()).toBe('melk');

        host.text.set('kaas');
        await settle();
        expect(field().value).toBe('kaas');
    });

    it('shows a clear button only while there is text, which empties the field and puts the cursor back', async () => {
        expect(page.querySelector('.clear-button')).toBeNull();

        host.text.set('melk');
        await settle();
        expect(field().value).toBe('melk');

        click(page, '.clear-button');
        await settle();

        expect(host.text()).toBe('');
        expect(field().value).toBe('');
        expect(document.activeElement).toBe(field());
        expect(page.querySelector('.clear-button')).toBeNull();
    });

    it('becomes a combobox for a list of options, and passes focus and keys on', async () => {
        host.combobox.set({ listId: 'options', expanded: true, activeId: 'options-0' });
        await settle();

        expect(field().getAttribute('role')).toBe('combobox');
        expect(field().getAttribute('aria-autocomplete')).toBe('list');
        expect(field().getAttribute('aria-controls')).toBe('options');
        expect(field().getAttribute('aria-expanded')).toBe('true');
        expect(field().getAttribute('aria-activedescendant')).toBe('options-0');

        field().dispatchEvent(new Event('focus'));
        field().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
        expect(host.events).toEqual(['focus', 'ArrowDown']);
    });
});
