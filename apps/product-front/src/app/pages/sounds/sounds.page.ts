import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { IconComponent } from '../../components/icon/icon.component';
import { PlayTargetComponent } from '../../components/play-target/play-target.component';
import { SoundSettingsComponent } from '../../components/sound-settings/sound-settings.component';

@Component({
    selector: 'app-sounds-page',
    standalone: true,
    imports: [RouterLink, TranslatePipe, PlayTargetComponent, SoundSettingsComponent, IconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './sounds.page.html',
    styleUrl: './sounds.page.scss'
})
export class SoundsPage {}
