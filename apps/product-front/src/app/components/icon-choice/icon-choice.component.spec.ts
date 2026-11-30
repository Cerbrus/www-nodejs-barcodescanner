import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { click, texts } from '../../../testing/fakes';
import { TranslateTesting } from '../../../testing/translate';
import { ApiService } from '../../services/api.service';
import { IconChoiceComponent } from './icon-choice.component';

describe('IconChoiceComponent', () => {
    let fixture: ComponentFixture<IconChoiceComponent>;
    let page: HTMLElement;
    const picked: Array<string> = [];

    beforeEach(async () => {
        picked.length = 0;
        TestBed.configureTestingModule({
            imports: [IconChoiceComponent, TranslateTesting],
            providers: [
                { provide: ApiService, useValue: { iconsUrl: '/icons', getIcons: () => of(['milk', 'bread']) } }
            ]
        });
        fixture = TestBed.createComponent(IconChoiceComponent);
        fixture.componentRef.setInput('item', { name: 'Melk', icon: 'milk' });
        fixture.componentRef.setInput('selected', 'milk');
        fixture.componentRef.setInput('suggested', 'bread');
        fixture.componentInstance.picked.subscribe((icon) => picked.push(icon));
        page = fixture.nativeElement as HTMLElement;
        await fixture.whenStable();
    });

    it('shows the icon large in its box with a pencil, named for a screen reader', () => {
        const icon = page.querySelector('button.icon-choice app-item-icon') as HTMLElement;

        expect(page.querySelector('button.icon-choice')?.getAttribute('aria-label')).toBe('item.chooseIcon');
        expect(icon.classList.contains('boxed')).toBe(true);
        expect(icon.dataset['size']).toBe('lg');
        expect(icon.querySelector('img')?.getAttribute('src')).toBe('/icons/milk.png');
        expect(texts(page, 'button.icon-choice > app-icon')).toEqual(['edit']);
        expect(page.querySelector('app-icon-picker')).toBeNull();
    });

    it('opens the picker on a tap, with the standard icon offered, and hands back the picked one', async () => {
        click(page, 'button.icon-choice');
        await fixture.whenStable();
        expect(texts(page, 'app-icon-picker .icon span').slice(0, 2)).toEqual(['icons.none', 'icons.standard']);

        click(page, 'app-icon-picker .icon', 1);
        await fixture.whenStable();

        expect(picked).toEqual(['bread']);
        expect(page.querySelector('app-icon-picker')).toBeNull();
    });
});
