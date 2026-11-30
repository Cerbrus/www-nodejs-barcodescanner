import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, of } from 'rxjs';

import { BackLinkComponent } from '../../components/back-link/back-link.component';
import { DisclosureComponent } from '../../components/disclosure/disclosure.component';
import { DATE_FORMATS } from '../../date-formats';
import { Release } from '../../models';
import { ApiService } from '../../services/api.service';

@Component({
    selector: 'app-changelog-page',
    standalone: true,
    imports: [DatePipe, TranslatePipe, BackLinkComponent, DisclosureComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './changelog.page.html',
    styleUrl: './changelog.page.scss'
})
export class ChangelogPage {
    protected readonly dates = DATE_FORMATS;
    protected readonly releases = toSignal(
        inject(ApiService)
            .getChangelog()
            .pipe(catchError(() => of([] as Array<Release>)))
    );

    private readonly open = signal<string | undefined>(undefined);

    protected isOpen(release: Release): boolean {
        return this.open() === release.version;
    }

    protected toggle(release: Release): void {
        this.open.set(this.isOpen(release) ? undefined : release.version);
    }
}
