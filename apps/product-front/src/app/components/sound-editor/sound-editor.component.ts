import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    Injector,
    afterNextRender,
    computed,
    effect,
    inject,
    input,
    linkedSignal,
    output,
    signal,
    viewChild
} from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable, finalize, tap } from 'rxjs';

import {
    BLOCK_KINDS,
    DEFAULT_NOTE_HZ,
    DEFAULT_SLIDE_TO_HZ,
    MAX_SOUND_MILLISECONDS,
    MAX_SOUND_NAME_LENGTH,
    PITCHED_KINDS,
    SOUND_NOTES,
    SOUND_RATES,
    Sound,
    SoundBlock
} from '@barcodescanner/shared';

import { FeedbackSettings } from '../../models';
import { ApiService } from '../../services/api.service';
import { SoundPlayerService } from '../../services/sound-player.service';
import { ConfirmComponent } from '../confirm/confirm.component';
import { IconComponent } from '../icon/icon.component';
import { SheetComponent } from '../sheet/sheet.component';
import { SoundStaffComponent } from '../sound-staff/sound-staff.component';

export interface SoundSaved {
    settings: FeedbackSettings;
    soundId?: string;
    copy?: boolean;
}

const DURATIONS = [
    10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 120, 140, 160, 180, 200, 250, 300, 350, 400, 450, 500, 600, 700, 800, 900,
    1000, 1200, 1400, 1600, 1800, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 6000, 7000, 8000, 9000, 10000
];

const NEW_BLOCK: Record<SoundBlock['kind'], SoundBlock> = {
    beep: { kind: 'beep', ms: 100, hz: DEFAULT_NOTE_HZ },
    pause: { kind: 'pause', ms: 100 },
    trill: { kind: 'trill', ms: 300, rate: 20, hz: DEFAULT_NOTE_HZ },
    buzz: { kind: 'buzz', ms: 300, hz: DEFAULT_NOTE_HZ },
    slide: { kind: 'slide', ms: 200, hz: DEFAULT_NOTE_HZ, toHz: DEFAULT_SLIDE_TO_HZ }
};

const NOTE_VALUES = SOUND_NOTES.map((note) => note.hz);

function closestStep(values: Array<number>, target: number): number {
    const closest = values.reduce((best, value) => (Math.abs(value - target) < Math.abs(best - target) ? value : best));

    return values.indexOf(closest);
}

function pitchOf(kind: SoundBlock['kind'], kept: SoundBlock): Partial<SoundBlock> {
    if (!PITCHED_KINDS.includes(kind) || !PITCHED_KINDS.includes(kept.kind) || kept.hz === undefined) {
        return {};
    }

    return kind === 'slide' && kept.hz === DEFAULT_SLIDE_TO_HZ
        ? { hz: kept.hz, toHz: DEFAULT_NOTE_HZ }
        : { hz: kept.hz };
}

@Component({
    selector: 'app-sound-editor',
    standalone: true,
    imports: [TranslatePipe, ConfirmComponent, SheetComponent, SoundStaffComponent, IconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './sound-editor.component.html',
    styleUrl: './sound-editor.component.scss'
})
export class SoundEditorComponent {
    public readonly sound = input<Sound>();
    public readonly shownName = input('');
    public readonly inUse = input(false);
    public readonly selectName = input(false);
    public readonly saved = output<SoundSaved>();
    public readonly closed = output<void>();

    protected readonly kinds = BLOCK_KINDS;
    protected readonly rates = SOUND_RATES;
    protected readonly pitched = PITCHED_KINDS;
    protected readonly maxMilliseconds = MAX_SOUND_MILLISECONDS;
    protected readonly durations = DURATIONS;
    protected readonly notes = SOUND_NOTES;
    protected readonly maxNameLength = MAX_SOUND_NAME_LENGTH;
    protected readonly name = linkedSignal(() => this.shownName());
    protected readonly tune = linkedSignal(() => this.sound()?.tune ?? false);
    protected readonly blocks = linkedSignal<Array<SoundBlock>>(() => this.sound()?.blocks ?? [NEW_BLOCK.beep]);
    protected readonly busy = signal(false);
    protected readonly confirmingDelete = signal(false);
    protected readonly total = computed(() => this.blocks().reduce((sum, block) => sum + block.ms, 0));
    protected readonly problem = computed(() => {
        if (this.total() > MAX_SOUND_MILLISECONDS) {
            return 'sound.tooLong';
        }

        if (this.blocks().every((block) => block.kind === 'pause')) {
            return 'sound.needsSound';
        }

        return this.blocks().some((block) => block.kind === 'slide' && block.hz === block.toHz)
            ? 'sound.sameNotes'
            : undefined;
    });

    protected readonly canSave = computed(() => !this.problem() && this.name().trim());

    private readonly api = inject(ApiService);
    private readonly player = inject(SoundPlayerService);
    private readonly translate = inject(TranslateService);
    private readonly injector = inject(Injector);
    private readonly nameField = viewChild.required<ElementRef<HTMLInputElement>>('nameField');

    constructor() {
        effect(() => {
            if (this.selectName() && this.sound()) {
                afterNextRender(
                    () => {
                        const field = this.nameField().nativeElement;
                        field.focus();
                        field.select();
                    },
                    { injector: this.injector }
                );
            }
        });
    }

    protected durationStep(ms: number): number {
        return closestStep(DURATIONS, ms);
    }

    protected noteStep(hz = DEFAULT_NOTE_HZ): number {
        return closestStep(NOTE_VALUES, hz);
    }

    protected change(index: number, field: 'ms' | 'rate' | 'hz' | 'toHz', value: string | number): void {
        this.blocks.update((blocks) =>
            blocks.map((block, at) => (at === index ? { ...block, [field]: Number(value) } : block))
        );
    }

    protected changeKind(index: number, value: string): void {
        const kind = this.kinds.find((candidate) => candidate === value) ?? 'beep';
        this.blocks.update((blocks) =>
            blocks.map((block, at) =>
                at === index ? { ...NEW_BLOCK[kind], ms: block.ms, ...pitchOf(kind, block) } : block
            )
        );
    }

    protected add(kind: SoundBlock['kind']): void {
        this.blocks.update((blocks) => [...blocks, NEW_BLOCK[kind]]);
    }

    protected remove(index: number): void {
        this.blocks.update((blocks) => blocks.filter((_, at) => at !== index));
    }

    protected move(index: number, by: number): void {
        this.blocks.update((blocks) => {
            const moved = [...blocks];
            [moved[index], moved[index + by]] = [moved[index + by], moved[index]];
            return moved;
        });
    }

    protected play(): void {
        this.player.playBlocks(this.blocks());
    }

    protected save(asNew: boolean): void {
        const sound = this.sound();
        const name = this.name().trim();
        if (!sound) {
            this.finish(this.api.createSound(name, this.blocks(), this.tune()), true);
        } else if (asNew) {
            const suffix = this.translate.instant('sound.copySuffix') as string;
            const copyName = `${name.slice(0, MAX_SOUND_NAME_LENGTH - suffix.length - 1)} ${suffix}`;
            this.finish(this.api.createSound(copyName, this.blocks(), this.tune()), true, true);
        } else {
            const keepName = !sound.name && name === this.shownName();
            this.finish(this.api.changeSound(sound.id, keepName ? undefined : name, this.blocks(), this.tune()), false);
        }
    }

    protected delete(): void {
        const sound = this.sound();
        if (sound) {
            this.finish(this.api.deleteSound(sound.id), false);
        }
    }

    private finish(request: Observable<FeedbackSettings>, created: boolean, copy = false): void {
        this.busy.set(true);
        request
            .pipe(
                tap((settings) =>
                    this.saved.emit({ settings, soundId: created ? settings.sounds.at(-1)?.id : undefined, copy })
                ),
                finalize(() => this.busy.set(false))
            )
            .subscribe();
    }
}
