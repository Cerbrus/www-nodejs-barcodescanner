import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { FakeStore, fakeStore, item, texts } from '../../../testing/fakes';
import { TranslateTesting } from '../../../testing/translate';
import { Recipe } from '../../models';
import { ApiService } from '../../services/api.service';
import { RecipeStore } from '../../services/recipe.store';
import { ShoppingStore } from '../../services/shopping.store';
import { SKINS } from '../../skins';
import { DesignPage } from './design.page';

const BLACK = 'rgb(0, 0, 0)';
const WHITE = 'rgb(255, 255, 255)';
const SECTIONS = 7;
const TILES = 5;

const ALL_THEMES_MILLISECONDS = 30_000;

describe('DesignPage', { timeout: ALL_THEMES_MILLISECONDS }, () => {
    let fixture: ComponentFixture<DesignPage>;
    let page: HTMLElement;
    let store: FakeStore;

    const open = async (): Promise<void> => {
        fixture = TestBed.createComponent(DesignPage);
        page = fixture.nativeElement as HTMLElement;
        fixture.autoDetectChanges();
        await fixture.whenStable();
    };
    const strips = (): Array<HTMLElement> => Array.from(page.querySelectorAll<HTMLElement>('.strip'));
    const columns = (strip: HTMLElement): Array<HTMLElement> => Array.from(strip.querySelectorAll('.column'));
    const scrollable = (strip: HTMLElement): void => {
        let left = 0;
        Object.defineProperty(strip, 'scrollLeft', {
            get: () => left,
            set: (value: number) => {
                left = value;
                strip.dispatchEvent(new Event('scroll'));
            }
        });
    };

    const computed = window.getComputedStyle.bind(window);

    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem('skin', 'comic');
        vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
            const token = (element as HTMLElement).dataset['token'];
            return token
                ? ({ backgroundColor: token === 'text' ? BLACK : WHITE } as CSSStyleDeclaration)
                : computed(element, pseudo);
        });
        store = fakeStore([
            item(1, 'Melk'),
            { ...item(2, 'Kaas'), icon: 'kaas' },
            item(3, 'Brood', 'brood'),
            item(4, 'Eieren'),
            item(5, 'Koffie'),
            item(6, 'Thee')
        ]);
        TestBed.configureTestingModule({
            imports: [DesignPage, TranslateTesting],
            providers: [
                provideRouter([]),
                { provide: ShoppingStore, useValue: store },
                { provide: RecipeStore, useValue: store.recipeStore },
                {
                    provide: ApiService,
                    useValue: {
                        iconsUrl: '/icons',
                        recipePictureUrl: ({ id, picture }: Recipe) => picture && `/recipes/${id}/picture`
                    }
                }
            ]
        });
    });

    afterEach(() => vi.restoreAllMocks());

    it('shows every theme in light and dark, the chosen theme first, in every section', async () => {
        await open();

        expect(strips()).toHaveLength(SECTIONS);
        for (const strip of strips()) {
            expect(columns(strip)).toHaveLength(SKINS.length * 2);
        }
        const [first, second, third] = columns(strips()[0]);
        expect([first.dataset['skin'], first.dataset['theme']]).toEqual(['comic', 'light']);
        expect([second.dataset['skin'], second.dataset['theme']]).toEqual(['comic', 'dark']);
        expect(third.dataset['skin']).toBe('default');
    });

    it('reads each colour as the column draws it, and flags contrast below 4.5:1', async () => {
        await open();

        const column = columns(strips()[0])[0];
        const swatch = (token: string): Array<string> =>
            texts(column.querySelector(`[data-token="${token}"]`)?.parentElement as Element, 'code');
        expect(swatch('text')).toEqual(['--text', '#000000']);
        expect(swatch('page')).toEqual(['--page', '#ffffff']);

        const pairs = columns(strips()[1])[0].querySelectorAll('.pair');
        expect(pairs[0].textContent).toContain('21.0');
        expect(pairs[0].querySelector('.ratio.low')).toBeNull();
        expect(pairs[1].textContent).toContain('1.0');
        expect(pairs[1].querySelector('.ratio.low app-icon')).not.toBeNull();
    });

    it('measures a tile against the page as a theme that tints its tiles draws it', async () => {
        vi.mocked(window.getComputedStyle).mockImplementation((element, pseudo) => {
            const target = element as HTMLElement;
            const token = target.dataset['token'];
            if (token) {
                return { backgroundColor: token === 'tile-buy' ? BLACK : WHITE } as CSSStyleDeclaration;
            }
            return target.dataset['column']
                ? ({
                      getPropertyValue: () => (target.dataset['column'] === 'comic-light' ? '50%' : '')
                  } as unknown as CSSStyleDeclaration)
                : computed(element, pseudo);
        });
        await open();

        const [light, dark] = columns(strips()[1]).map((column) => column.querySelectorAll<HTMLElement>('.pair')[6]);
        expect(light.textContent).toContain('3.9');
        expect(dark.textContent).toContain('21.0');
    });

    it('shows every shared piece a theme styles, from the back link to the toasts and the log', async () => {
        await open();
        const column = columns(strips()[6])[0];

        expect(column.querySelector('app-back-link .back-bar')).not.toBeNull();
        expect(column.querySelector('app-disclosure button.disclosure')).not.toBeNull();
        expect(column.querySelectorAll('app-icon-choice')).toHaveLength(1);
        expect(texts(column, 'app-item-icon')).toEqual(['', '🥚', 'D']);
        expect(column.querySelector('.empty')).not.toBeNull();
        expect(column.querySelector('.version')).not.toBeNull();
        expect(Array.from(column.querySelectorAll('app-toast'), (toast) => toast.classList[1])).toEqual([
            'ok',
            'attention',
            'error'
        ]);
        expect(column.querySelector('.sheet app-sheet-actions')).not.toBeNull();
        expect(Array.from(column.querySelectorAll('app-log-line'), (line) => line.classList[1])).toEqual([
            'info',
            'debug',
            'warning',
            'error'
        ]);
    });

    it('shows list tiles of every tone and recipe tiles from the catalog, products with an icon first', async () => {
        store.recipeStore.recipes.set([
            {
                id: 7,
                name: 'Soep',
                category: 'soup',
                picture: 'abc',
                ingredients: [{ catalogItemId: 2, quantity: 1, note: '' }]
            } as Recipe
        ]);
        await open();
        const column = columns(strips()[5])[0];

        expect(texts(column, 'app-item-tile .name')).toEqual(['Kaas', 'Melk', 'Brood', 'Eieren', 'Koffie']);
        expect(column.querySelectorAll('app-item-tile')).toHaveLength(TILES);
        expect(Array.from(column.querySelectorAll('.tile'), (tile) => tile.classList[1])).toEqual([
            'buy',
            'buy',
            'buy',
            'recent',
            'neutral'
        ]);
        expect(column.querySelectorAll('.flow-label')).toHaveLength(1);
        expect(texts(column, '.recipe-name')).toEqual(['design.recipe', 'Soep']);
        expect(column.querySelector('img.recipe-picture')?.getAttribute('src')).toBe('/recipes/7/picture');
        expect(column.querySelectorAll('.recipe-icon')).toHaveLength(TILES + 1);
    });

    it('scrolls every section sideways together', async () => {
        await open();
        strips().forEach(scrollable);

        strips()[2].scrollLeft = 480;

        expect(strips().map((strip) => strip.scrollLeft)).toEqual(Array(SECTIONS).fill(480));
    });
});
