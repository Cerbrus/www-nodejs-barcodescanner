import { DecimalPipe } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    afterNextRender,
    afterRenderEffect,
    computed,
    inject,
    signal,
    viewChildren
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { merge } from 'rxjs';

import { LogLine, recipeCategoryOf } from '@barcodescanner/shared';

import { READABLE_CONTRAST, Rgb, contrast, mix, parseColour, toHex } from '../../colours';
import { BackLinkComponent } from '../../components/back-link/back-link.component';
import { ConfirmComponent } from '../../components/confirm/confirm.component';
import { DisclosureComponent } from '../../components/disclosure/disclosure.component';
import { IconComponent } from '../../components/icon/icon.component';
import { IconChoiceComponent } from '../../components/icon-choice/icon-choice.component';
import { ItemIconComponent } from '../../components/item-icon/item-icon.component';
import { ItemTileComponent } from '../../components/item-tile/item-tile.component';
import { LogLineComponent } from '../../components/log-line/log-line.component';
import { RecipeFaceComponent, recipeFaceIcons } from '../../components/recipe-face/recipe-face.component';
import { SearchFieldComponent } from '../../components/search-field/search-field.component';
import { Segment, SegmentsComponent } from '../../components/segments/segments.component';
import { SheetActionsComponent } from '../../components/sheet-actions/sheet-actions.component';
import { ToastComponent } from '../../components/toast/toast.component';
import { CatalogItem, Recipe } from '../../models';
import { RECIPE_CATEGORY_ICONS } from '../../recipe-categories';
import { ApiService } from '../../services/api.service';
import { RecipeStore } from '../../services/recipe.store';
import { ShoppingStore } from '../../services/shopping.store';
import { ThemeService } from '../../services/theme.service';
import { SKINS, Skin } from '../../skins';

const COLOURS = [
    'page',
    'surface',
    'text',
    'text-muted',
    'line',
    'accent',
    'accent-text',
    'tile-buy',
    'tile-recent',
    'tile-neutral',
    'tile-text',
    'tile-recent-text',
    'warning',
    'warning-text',
    'danger',
    'danger-text',
    'toast',
    'toast-text',
    'photo-backdrop',
    'camera',
    'camera-text',
    'print-paper',
    'print-ink'
] as const;
type Colour = (typeof COLOURS)[number];

const PAIRS: ReadonlyArray<readonly [Colour, Colour]> = [
    ['text', 'page'],
    ['text-muted', 'page'],
    ['text', 'surface'],
    ['text-muted', 'surface'],
    ['accent', 'surface'],
    ['accent-text', 'accent'],
    ['tile-text', 'tile-buy'],
    ['tile-recent-text', 'tile-recent'],
    ['tile-text', 'tile-neutral'],
    ['warning-text', 'warning'],
    ['danger', 'surface'],
    ['danger-text', 'danger'],
    ['toast-text', 'toast']
];

const PERCENT = 100;
const LOG_LINES: ReadonlyArray<Pick<LogLine, 'level' | 'source' | 'message' | 'time'>> = [
    { level: 'info', source: 'agent', message: 'scanner connected', time: '2026-12-05T08:00:00Z' },
    { level: 'debug', source: 'app', message: 'lookup 8710400000000 in 4 shops', time: '2026-12-05T08:00:02Z' },
    { level: 'warning', source: 'app', message: 'jumbo did not answer in time', time: '2026-12-05T08:00:05Z' },
    { level: 'error', source: 'phone', message: 'push failed: subscription gone', time: '2026-12-05T08:00:09Z' }
];
const BUY_TILES = 3;
const SAMPLE_TILES = 5;

const MODES = ['light', 'dark'] as const;
type Mode = (typeof MODES)[number];

const SAMPLE_SEGMENTS: ReadonlyArray<Segment<Mode>> = [
    { value: 'light', label: 'theme.light', icon: 'light_mode' },
    { value: 'dark', label: 'theme.dark', icon: 'dark_mode' }
];

interface Column {
    id: string;
    skin: Skin;
    mode: Mode;
}

interface Reading {
    hex: Partial<Record<Colour, string>>;
    pairs: Array<{ text: Colour; background: Colour; fill: string; ratio?: number; low: boolean }>;
}

@Component({
    selector: 'app-design-page',
    standalone: true,
    imports: [
        DecimalPipe,
        TranslatePipe,
        BackLinkComponent,
        ConfirmComponent,
        DisclosureComponent,
        IconComponent,
        IconChoiceComponent,
        ItemIconComponent,
        ItemTileComponent,
        LogLineComponent,
        SheetActionsComponent,
        ToastComponent,
        RecipeFaceComponent,
        SearchFieldComponent,
        SegmentsComponent
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './design.page.html',
    styleUrl: './design.page.scss'
})
export class DesignPage {
    protected readonly sections = ['colours', 'contrast', 'type', 'shape', 'icons', 'tiles', 'components'];
    protected readonly colours = COLOURS;
    protected readonly textSizes = ['2xs', 'xs', 'sm', 'base', 'lg', 'xl'];
    protected readonly weights = ['normal', 'semibold', 'bold'];
    protected readonly radii = ['xs', 'sm', 'md', 'lg', 'xl', 'full'];
    protected readonly shadows = ['shadow', 'shadow-control', 'shadow-float'];
    protected readonly iconSizes = ['xs', 'sm', 'md', 'lg', 'xl', '2xl'];
    protected readonly segments = SAMPLE_SEGMENTS;
    protected readonly logLines = LOG_LINES;

    private readonly theme = inject(ThemeService);
    private readonly store = inject(ShoppingStore);
    private readonly recipeStore = inject(RecipeStore);
    private readonly api = inject(ApiService);
    private readonly translate = inject(TranslateService);
    private readonly languageChanged = toSignal(merge(this.translate.onLangChange, this.translate.onTranslationChange));
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
    private readonly destroyRef = inject(DestroyRef);
    private readonly strips = viewChildren<ElementRef<HTMLElement>>('strip');
    private readonly measured = signal<Record<string, Rgb | undefined>>({});
    private readonly tints = signal<Record<string, number>>({});

    protected readonly columns = computed((): Array<Column> => {
        const first = this.theme.shown();
        return [first, ...SKINS.filter((skin) => skin !== first)].flatMap((skin) =>
            MODES.map((mode) => ({ id: `${skin}-${mode}`, skin, mode }))
        );
    });

    protected readonly samples = computed(() => {
        const all = this.store.items();
        const items = [...all.filter(({ icon }) => icon), ...all.filter(({ icon }) => !icon)].slice(0, SAMPLE_TILES);
        const pictured = this.recipeStore.recipes().find(({ picture }) => picture);
        const iconsOf = (recipe: Recipe): ReturnType<typeof recipeFaceIcons> =>
            recipeFaceIcons(
                recipe.ingredients.flatMap(({ catalogItemId }) => this.store.itemById(catalogItemId) ?? []),
                this.api.iconsUrl
            );
        return {
            buy: items.slice(0, BUY_TILES),
            recent: items.at(BUY_TILES),
            neutral: items.at(BUY_TILES + 1),
            section: this.store.sections().find(({ id }) => id === items[0]?.sectionId),
            icons: recipeFaceIcons(items, this.api.iconsUrl),
            pictured: pictured && {
                name: pictured.name,
                picture: this.api.recipePictureUrl(pictured, 'small'),
                categoryIcon: RECIPE_CATEGORY_ICONS[recipeCategoryOf(pictured.category)],
                icons: iconsOf(pictured)
            }
        };
    });

    protected readonly iconSamples = computed((): Array<Pick<CatalogItem, 'name' | 'icon' | 'emoji'>> => {
        this.languageChanged();
        const withIcon = this.store.items().find(({ icon }) => icon);
        return [
            ...(withIcon ? [withIcon] : []),
            { name: this.translate.instant('design.eggs'), emoji: '🥚' },
            { name: this.translate.instant('design.bread') }
        ];
    });

    protected readonly readings = computed((): Record<string, Reading> => {
        const measured = this.measured();
        const tints = this.tints();
        return Object.fromEntries(
            this.columns().map((column) => {
                const colour = (token: Colour): Rgb | undefined => measured[`${column.id}:${token}`];
                const hex = Object.fromEntries(
                    COLOURS.map((token) => [token, colour(token)]).flatMap(([token, rgb]) =>
                        rgb ? [[token, toHex(rgb as Rgb)]] : []
                    )
                );
                const tint = tints[column.id] ?? 1;
                const page = colour('page');
                const tinted = (token: Colour): Rgb | undefined => {
                    const rgb = colour(token);
                    return rgb && page && tint < 1 ? mix(rgb, page, tint) : rgb;
                };
                const pairs = PAIRS.map(([text, background]) => {
                    const tile = background.startsWith('tile-');
                    const [front, back] = [colour(text), tile ? tinted(background) : colour(background)];
                    const ratio = front && back ? contrast(front, back) : undefined;
                    const fill = tile
                        ? `color-mix(in srgb, var(--${background}) var(--tile-tint), var(--page))`
                        : `var(--${background})`;
                    return { text, background, fill, ratio, low: ratio !== undefined && ratio < READABLE_CONTRAST };
                });
                return [column.id, { hex, pairs }];
            })
        );
    });

    constructor() {
        afterRenderEffect({
            earlyRead: () => {
                this.columns();
                return this.measure();
            },
            write: (found) => {
                const { colours, tints } = found();
                this.measured.set(colours);
                this.tints.set(tints);
            }
        });
        afterNextRender(() => this.syncScrolling());
    }

    private measure(): { colours: Record<string, Rgb | undefined>; tints: Record<string, number> } {
        const host = this.host.nativeElement;
        const chips = host.querySelectorAll<HTMLElement>('[data-token]');
        const columns = host.querySelectorAll<HTMLElement>('[data-column]');
        return {
            colours: Object.fromEntries(
                Array.from(chips, (chip) => [
                    `${chip.closest('[data-column]')?.getAttribute('data-column')}:${chip.dataset['token']}`,
                    parseColour(getComputedStyle(chip).backgroundColor)
                ])
            ),
            tints: Object.fromEntries(
                Array.from(columns, (column) => [
                    column.dataset['column'],
                    (parseFloat(getComputedStyle(column).getPropertyValue('--tile-tint')) || PERCENT) / PERCENT
                ])
            )
        };
    }

    private syncScrolling(): void {
        const strips = this.strips().map((strip) => strip.nativeElement);
        const following = new WeakSet<HTMLElement>();
        const follow = (event: Event): void => {
            const leader = event.target as HTMLElement;

            if (following.delete(leader)) {
                return;
            }

            strips
                .filter((strip) => strip !== leader && strip.scrollLeft !== leader.scrollLeft)
                .forEach((strip) => {
                    following.add(strip);
                    strip.scrollLeft = leader.scrollLeft;
                });
        };

        strips.forEach((strip) => strip.addEventListener('scroll', follow, { passive: true }));
        this.destroyRef.onDestroy(() => strips.forEach((strip) => strip.removeEventListener('scroll', follow)));
    }
}
