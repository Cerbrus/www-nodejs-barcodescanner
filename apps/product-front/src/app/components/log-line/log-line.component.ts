import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { LogLevel, LogSource } from '@barcodescanner/shared';

import { DATE_FORMATS } from '../../date-formats';

@Component({
    selector: 'app-log-line',
    standalone: true,
    imports: [DatePipe],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './log-line.component.html',
    styleUrl: './log-line.component.scss',
    host: { class: 'line', '[class]': 'level()' }
})
export class LogLineComponent {
    public readonly message = input.required<string>();
    public readonly level = input<LogLevel>('info');
    public readonly time = input<string>();
    public readonly source = input<LogSource>();

    protected readonly dates = DATE_FORMATS;
}
