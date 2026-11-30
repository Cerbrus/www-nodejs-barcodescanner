import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, finalize, of, tap } from 'rxjs';

import { MAX_RECIPE_SOURCE_URL_LENGTH } from '@barcodescanner/shared';

import { IconComponent } from '../../components/icon/icon.component';
import { PictureCutComponent } from '../../components/picture-cut/picture-cut.component';
import { ApiService } from '../../services/api.service';

@Component({
    selector: 'app-recipe-picture',
    standalone: true,
    imports: [FormsModule, TranslatePipe, IconComponent, PictureCutComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './recipe-picture.component.html',
    host: { class: 'block' }
})
export class RecipePictureComponent {
    public readonly current = input<string>();
    public readonly picture = model<Blob | null>();

    protected readonly linkLength = MAX_RECIPE_SOURCE_URL_LENGTH;
    protected readonly choice = signal<Blob | undefined>(undefined);
    protected readonly link = signal('');
    protected readonly fetching = signal(false);
    protected readonly shown = computed(() =>
        this.picture() === null ? undefined : (this.address() ?? this.current())
    );

    private readonly address = signal<string | undefined>(undefined);
    private readonly api = inject(ApiService);

    constructor() {
        effect((onCleanup) => {
            const picture = this.picture();
            const address = picture ? URL.createObjectURL(picture) : undefined;
            this.address.set(address);
            if (address) {
                onCleanup(() => URL.revokeObjectURL(address));
            }
        });
    }

    protected choose(field: HTMLInputElement): void {
        const file = field.files?.[0];
        field.value = '';
        if (file) {
            this.choice.set(file);
        }
    }

    protected fetch(): void {
        this.fetching.set(true);
        this.api
            .fetchPicture(this.link().trim())
            .pipe(
                tap((picture) => {
                    this.link.set('');
                    this.choice.set(picture);
                }),
                catchError(() => of(undefined)),
                finalize(() => this.fetching.set(false))
            )
            .subscribe();
    }

    protected use(picture: Blob): void {
        this.picture.set(picture);
        this.choice.set(undefined);
    }

    protected remove(): void {
        this.picture.set(this.current() ? null : undefined);
    }
}
