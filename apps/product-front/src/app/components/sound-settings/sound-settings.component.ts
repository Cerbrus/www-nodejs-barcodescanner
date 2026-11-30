import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, of, tap } from 'rxjs';

import { NO_SOUND, RANDOM_TUNE, Sound } from '@barcodescanner/shared';

import { FeedbackSettings } from '../../models';
import { ApiService } from '../../services/api.service';
import { SoundPlayerService } from '../../services/sound-player.service';
import { IconComponent } from '../icon/icon.component';
import { SheetComponent } from '../sheet/sheet.component';
import { SoundEditorComponent, SoundSaved } from '../sound-editor/sound-editor.component';
import { SoundStaffComponent } from '../sound-staff/sound-staff.component';

type SoundTab = 'noises' | 'tunes';

interface Editing {
    sound?: Sound;
    forEvent?: string;
    copy?: boolean;
}

@Component({
    selector: 'app-sound-settings',
    standalone: true,
    imports: [TranslatePipe, SheetComponent, SoundEditorComponent, SoundStaffComponent, IconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './sound-settings.component.html',
    styleUrl: './sound-settings.component.scss'
})
export class SoundSettingsComponent {
    protected readonly noSound = NO_SOUND;
    protected readonly randomTune = RANDOM_TUNE;
    protected readonly settings = signal<FeedbackSettings | undefined>(undefined);
    protected readonly failed = signal(false);
    protected readonly picking = signal<string | undefined>(undefined);
    protected readonly editing = signal<Editing | undefined>(undefined);
    protected readonly tab = signal<SoundTab>('noises');
    protected readonly tabs = computed(() => {
        const sounds = this.settings()?.sounds ?? [];

        return [
            { key: 'noises' as const, label: 'sound.noises', sounds: sounds.filter((sound) => !sound.tune) },
            { key: 'tunes' as const, label: 'sound.tunes', sounds: sounds.filter((sound) => sound.tune) }
        ];
    });

    protected readonly pickerGroups = computed(() => this.tabs().filter((group) => group.sounds.length));
    protected readonly shownSounds = computed(
        () => this.tabs().find((group) => group.key === this.tab())?.sounds ?? []
    );

    protected readonly player = inject(SoundPlayerService);
    private readonly api = inject(ApiService);

    constructor() {
        this.api
            .getFeedbackSettings()
            .pipe(
                tap((settings) => this.settings.set(settings)),
                catchError(() => {
                    this.failed.set(true);
                    return of(undefined);
                })
            )
            .subscribe();
    }

    protected soundOf(id: string): Sound | undefined {
        return this.settings()?.sounds.find((sound) => sound.id === id);
    }

    protected chosenFor(event: string): string | undefined {
        return this.settings()?.events.find((row) => row.event === event)?.soundId;
    }

    protected inUse(id: string): boolean {
        return this.settings()?.events.some((row) => row.soundId === id) ?? false;
    }

    protected choose(event: string, soundId: string): void {
        this.picking.set(undefined);
        this.api
            .setFeedbackSound(event, soundId)
            .pipe(
                tap((settings) => this.settings.set(settings)),
                tap(() => this.soundOf(soundId) && this.play(soundId))
            )
            .subscribe();
    }

    protected startNew(event?: string): void {
        this.picking.set(undefined);
        this.editing.set({ forEvent: event });
    }

    protected saved({ settings, soundId, copy }: SoundSaved): void {
        const event = this.editing()?.forEvent;
        const copied = copy ? settings.sounds.find((sound) => sound.id === soundId) : undefined;
        this.editing.set(copied ? { sound: copied, copy: true } : undefined);
        this.settings.set(settings);
        if (event && soundId) {
            this.choose(event, soundId);
        }
    }

    protected play(soundId: string): void {
        const sound = this.soundOf(soundId);
        if (sound) {
            this.player.playSound(sound);
        }
    }
}
