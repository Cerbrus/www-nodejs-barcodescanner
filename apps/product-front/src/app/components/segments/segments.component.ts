import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

import { IconName } from '../../icon-names';
import { IconComponent } from '../icon/icon.component';

export interface Segment<T> {
    value: T;
    label: string;
    icon?: IconName;
    text?: string;
    shortLabel?: string;
    expanded?: boolean;
}

@Component({
    selector: 'app-segments',
    standalone: true,
    imports: [TranslatePipe, IconComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './segments.component.html',
    host: { class: 'segments', '[class.wide]': 'wide()' }
})
export class SegmentsComponent<T> {
    public readonly options = input.required<ReadonlyArray<Segment<T>>>();
    public readonly labels = input<'hidden' | 'shown' | 'chosen'>('hidden');
    public readonly wide = input(false);
    public readonly value = model.required<T>();

    public readonly picked = output<T>();

    protected pick(option: Segment<T>): void {
        this.value.set(option.value);
        this.picked.emit(option.value);
    }
}
