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
import { TranslatePipe } from '@ngx-translate/core';

import { READABLE_CONTRAST, Rgb, contrast, parseColour, toHex } from '../../colours';
import { BackLinkComponent } from '../../components/back-link/back-link.component';
import { ConfirmComponent } from '../../components/confirm/confirm.component';
import { IconComponent } from '../../components/icon/icon.component';
import { SearchFieldComponent } from '../../components/search-field/search-field.component';
import { Segment, SegmentsComponent } from '../../components/segments/segments.component';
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
    pairs: Array<{ text: Colour; background: Colour; ratio?: number; low: boolean }>;
}

@Component({
    selector: 'app-design-page',
    standalone: true,
    imports: [
        DecimalPipe,
        TranslatePipe,
        BackLinkComponent,
        ConfirmComponent,
        IconComponent,
        SearchFieldComponent,
        SegmentsComponent
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './design.page.html',
    styleUrl: './design.page.scss'
})
export class DesignPage {
    protected readonly sections = ['colours', 'contrast', 'type', 'shape', 'icons', 'components'];
    protected readonly colours = COLOURS;
    protected readonly textSizes = ['2xs', 'xs', 'sm', 'base', 'lg', 'xl'];
    protected readonly weights = ['normal', 'semibold', 'bold'];
    protected readonly radii = ['xs', 'sm', 'md', 'lg', 'xl', 'full'];
    protected readonly shadows = ['shadow', 'shadow-control', 'shadow-float'];
    protected readonly iconSizes = ['xs', 'sm', 'md', 'lg', 'xl', '2xl'];
    protected readonly segments = SAMPLE_SEGMENTS;

    private readonly theme = inject(ThemeService);
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
    private readonly destroyRef = inject(DestroyRef);
    private readonly strips = viewChildren<ElementRef<HTMLElement>>('strip');
    private readonly measured = signal<Record<string, Rgb | undefined>>({});

    protected readonly columns = computed((): Array<Column> => {
        const first = this.theme.shown();
        return [first, ...SKINS.filter((skin) => skin !== first)].flatMap((skin) =>
            MODES.map((mode) => ({ id: `${skin}-${mode}`, skin, mode }))
        );
    });

    protected readonly readings = computed((): Record<string, Reading> => {
        const measured = this.measured();
        return Object.fromEntries(
            this.columns().map((column) => {
                const colour = (token: Colour): Rgb | undefined => measured[`${column.id}:${token}`];
                const hex = Object.fromEntries(
                    COLOURS.map((token) => [token, colour(token)]).flatMap(([token, rgb]) =>
                        rgb ? [[token, toHex(rgb as Rgb)]] : []
                    )
                );
                const pairs = PAIRS.map(([text, background]) => {
                    const [front, back] = [colour(text), colour(background)];
                    const ratio = front && back ? contrast(front, back) : undefined;
                    return { text, background, ratio, low: ratio !== undefined && ratio < READABLE_CONTRAST };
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
            write: (found) => this.measured.set(found())
        });
        afterNextRender(() => this.syncScrolling());
    }

    private measure(): Record<string, Rgb | undefined> {
        const chips = this.host.nativeElement.querySelectorAll<HTMLElement>('[data-token]');
        return Object.fromEntries(
            Array.from(chips, (chip) => [
                `${chip.closest('[data-column]')?.getAttribute('data-column')}:${chip.dataset['token']}`,
                parseColour(getComputedStyle(chip).backgroundColor)
            ])
        );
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
