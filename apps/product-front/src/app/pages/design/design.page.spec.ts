import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { texts } from '../../../testing/fakes';
import { TranslateTesting } from '../../../testing/translate';
import { SKINS } from '../../skins';
import { DesignPage } from './design.page';

const BLACK = 'rgb(0, 0, 0)';
const WHITE = 'rgb(255, 255, 255)';
const SECTIONS = 6;

const ALL_THEMES_MILLISECONDS = 30_000;

describe('DesignPage', { timeout: ALL_THEMES_MILLISECONDS }, () => {
    let fixture: ComponentFixture<DesignPage>;
    let page: HTMLElement;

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
        TestBed.configureTestingModule({ imports: [DesignPage, TranslateTesting], providers: [provideRouter([])] });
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

    it('scrolls every section sideways together', async () => {
        await open();
        strips().forEach(scrollable);

        strips()[2].scrollLeft = 480;

        expect(strips().map((strip) => strip.scrollLeft)).toEqual(Array(SECTIONS).fill(480));
    });
});
