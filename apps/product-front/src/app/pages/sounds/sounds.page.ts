import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { BackLinkComponent } from '../../components/back-link/back-link.component';
import { PlayTargetComponent } from '../../components/play-target/play-target.component';
import { SoundSettingsComponent } from '../../components/sound-settings/sound-settings.component';

@Component({
    selector: 'app-sounds-page',
    standalone: true,
    imports: [TranslatePipe, BackLinkComponent, PlayTargetComponent, SoundSettingsComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './sounds.page.html',
    styleUrl: './sounds.page.scss'
})
export class SoundsPage {}
