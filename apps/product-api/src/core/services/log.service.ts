import { Injectable } from '@nestjs/common';

import { LogLevel, LogLine, LogSource } from '@barcodescanner/shared';

import { logBuffer } from '../logging/log-buffer';
import { EventsService } from './events.service';

@Injectable()
export class LogService {
    constructor(events: EventsService) {
        logBuffer.onLine((line) => events.emit('log', line));
    }

    public add(source: LogSource, level: LogLevel, message: string): void {
        logBuffer.add(source, level, message);
    }

    public latest(limit: number): Array<LogLine> {
        return logBuffer.latest(limit);
    }
}
