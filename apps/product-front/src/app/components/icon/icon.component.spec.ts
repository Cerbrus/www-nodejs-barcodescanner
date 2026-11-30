import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { IconComponent } from './icon.component';

@Component({
    standalone: true,
    imports: [IconComponent],
    template: '<button type="button">Opslaan <app-icon class="muted" name="save" [label]="label()" /></button>'
})
class HostComponent {
    public readonly label = signal<string | undefined>(undefined);
}

describe('IconComponent', () => {
    const render = (label?: string): HTMLElement => {
        const fixture = TestBed.createComponent(HostComponent);
        fixture.componentInstance.label.set(label);
        fixture.detectChanges();

        return fixture.nativeElement.querySelector('app-icon') as HTMLElement;
    };

    it('shows the icon in the icon font, hidden from screen readers and from translation', () => {
        const icon = render();

        expect(icon.textContent?.trim()).toBe('save');
        expect(Array.from(icon.classList).sort()).toEqual(['material-symbols-outlined', 'muted']);
        expect(icon.getAttribute('aria-hidden')).toBe('true');
        expect(icon.getAttribute('translate')).toBe('no');
        expect(icon.getAttribute('role')).toBeNull();
    });

    it('is a picture with a name of its own when a label is given', () => {
        const icon = render('Concept');

        expect(icon.getAttribute('role')).toBe('img');
        expect(icon.getAttribute('aria-label')).toBe('Concept');
        expect(icon.getAttribute('aria-hidden')).toBeNull();
    });
});
