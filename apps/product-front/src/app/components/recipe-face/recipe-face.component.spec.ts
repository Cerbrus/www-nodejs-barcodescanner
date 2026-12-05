import { ComponentFixture, TestBed } from '@angular/core/testing';

import { texts } from '../../../testing/fakes';
import { RecipeFaceComponent } from './recipe-face.component';

describe('RecipeFaceComponent', () => {
    let fixture: ComponentFixture<RecipeFaceComponent>;
    let page: HTMLElement;
    const show = (inputs: Record<string, unknown>): void => {
        for (const [name, value] of Object.entries(inputs)) {
            fixture.componentRef.setInput(name, value);
        }
        fixture.detectChanges();
    };

    beforeEach(() => {
        TestBed.configureTestingModule({ imports: [RecipeFaceComponent] });
        fixture = TestBed.createComponent(RecipeFaceComponent);
        page = fixture.nativeElement as HTMLElement;
    });

    it('shows the icon of the category on a plain band when there is no picture', () => {
        show({ name: 'Pannenkoeken', categoryIcon: 'egg_alt' });

        expect(texts(page, '.recipe-picture.none')).toEqual(['egg_alt']);
        expect(texts(page, '.recipe-name')).toEqual(['Pannenkoeken']);
        expect(page.querySelector('.recipe-band.plain')).not.toBeNull();
    });

    it('shows the picture on a band over it, and says when the picture fails', () => {
        let failures = 0;
        fixture.componentInstance.pictureFailed.subscribe(() => failures++);
        show({ name: 'Soep', categoryIcon: 'soup_kitchen', picture: '/recipes/2/picture' });

        expect(page.querySelector('img.recipe-picture')?.getAttribute('src')).toBe('/recipes/2/picture');
        expect(page.querySelector('.recipe-band.plain')).toBeNull();

        page.querySelector('img')?.dispatchEvent(new Event('error'));
        expect(failures).toBe(1);
    });

    it('draws a product by its icon, or by its sign when it has none, and fades the picture on request', () => {
        show({
            name: 'Soep',
            categoryIcon: 'soup_kitchen',
            faded: true,
            icons: [
                { id: 1, mask: 'url("/icons/melk.png")', sign: 'M' },
                { id: 2, sign: '🥚' }
            ]
        });

        expect(page.querySelectorAll('.recipe-icon.masked')).toHaveLength(1);
        expect(texts(page, '.recipe-icon:not(.masked)')).toEqual(['🥚']);
        expect(page.querySelector('.recipe-picture.faded')).not.toBeNull();
    });

    it('shows only whole product icons: one that does not fit goes to a next line that is cut off', () => {
        show({ name: 'Soep', categoryIcon: 'soup_kitchen' });
        const rule = Array.from(document.styleSheets)
            .flatMap((styles) => Array.from(styles.cssRules))
            .map((found) => found.cssText)
            .find((found) => found.startsWith('.recipe-icons'));

        expect(rule).toContain('flex-wrap: wrap');
        expect(rule).toContain('height: 22px');
        expect(rule).toContain('overflow: hidden');
    });
});
