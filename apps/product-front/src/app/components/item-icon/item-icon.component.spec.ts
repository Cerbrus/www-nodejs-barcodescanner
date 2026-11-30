import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CatalogItem } from '../../models';
import { ApiService } from '../../services/api.service';
import { ItemIconComponent } from './item-icon.component';

describe('ItemIconComponent', () => {
    let fixture: ComponentFixture<ItemIconComponent>;
    let host: HTMLElement;

    const render = async (
        item: Pick<CatalogItem, 'name' | 'icon' | 'emoji'> | undefined,
        look: { boxed?: boolean; size?: 'sm' | 'md' | 'lg' } = {}
    ): Promise<void> => {
        TestBed.configureTestingModule({ providers: [{ provide: ApiService, useValue: { iconsUrl: '/icons' } }] });
        fixture = TestBed.createComponent(ItemIconComponent);
        fixture.componentRef.setInput('item', item);
        if (look.boxed !== undefined) {
            fixture.componentRef.setInput('boxed', look.boxed);
        }
        if (look.size) {
            fixture.componentRef.setInput('size', look.size);
        }
        host = fixture.nativeElement as HTMLElement;
        await fixture.whenStable();
    };

    it('shows the icon picture, then the emoji, then the first letter when the picture fails', async () => {
        await render({ name: 'melk', icon: 'milk carton', emoji: '🥛' });
        expect(host.querySelector('img')?.getAttribute('src')).toBe('/icons/milk%20carton.png');

        host.querySelector('img')?.dispatchEvent(new Event('error'));
        await fixture.whenStable();
        expect(host.querySelector('.emoji')?.textContent).toBe('🥛');

        TestBed.resetTestingModule();
        await render({ name: 'melk' });
        expect(host.querySelector('.letter')?.textContent).toBe('M');
    });

    it('draws an empty box for a product that is not known', async () => {
        await render(undefined, { boxed: true, size: 'sm' });

        expect(host.classList.contains('boxed')).toBe(true);
        expect(host.dataset['size']).toBe('sm');
        expect(host.querySelector('.letter')?.textContent).toBe('');
    });

    it('stands in its box only when asked, in the size asked for', async () => {
        await render({ name: 'brood' }, { size: 'lg' });
        expect([host.classList.contains('boxed'), host.dataset['size']]).toEqual([false, undefined]);

        TestBed.resetTestingModule();
        await render({ name: 'brood' }, { boxed: true });
        expect([host.classList.contains('boxed'), host.dataset['size']]).toEqual([true, 'md']);
    });
});
