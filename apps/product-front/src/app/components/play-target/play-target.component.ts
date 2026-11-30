import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { IconName } from '../../icon-names';
import { PLAY_TARGETS, PlayTarget, SoundPlayerService } from '../../services/sound-player.service';
import { IconComponent } from '../icon/icon.component';

@Component({
    selector: 'app-play-target',
    standalone: true,
    imports: [TranslatePipe, IconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './play-target.component.html',
    styleUrl: './play-target.component.scss',
    host: {
        '(document:click)': 'closeOutside($event)',
        '(document:keydown.escape)': 'volumeOpen.set(false)'
    }
})
export class PlayTargetComponent {
    protected readonly targets = PLAY_TARGETS;
    protected readonly icons: Record<PlayTarget, IconName> = { scanner: 'barcode_scanner', device: 'smartphone' };
    protected readonly player = inject(SoundPlayerService);
    protected readonly volumeOpen = signal(false);

    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

    protected choose(target: PlayTarget): void {
        if (target === 'device' && this.player.target() === 'device') {
            this.volumeOpen.update((open) => !open);
            return;
        }

        this.volumeOpen.set(false);
        this.player.useTarget(target);
    }

    protected closeOutside(event: Event): void {
        if (!this.host.nativeElement.contains(event.target as Node)) {
            this.volumeOpen.set(false);
        }
    }
}
