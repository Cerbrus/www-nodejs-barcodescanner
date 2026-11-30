import { ConsoleLogger } from '@nestjs/common';

import { logBuffer } from './log-buffer';

const STARTUP_NOISE = ['RouterExplorer', 'RoutesResolver', 'InstanceLoader'];

export class BufferedLogger extends ConsoleLogger {
    constructor(logFile: string) {
        super();
        logBuffer.open(logFile);
    }

    public override log(message: unknown, ...rest: Array<unknown>): void {
        super.log(message, ...rest);
        if (!STARTUP_NOISE.includes(String(rest.at(-1)))) {
            logBuffer.add('app', 'info', this.describe(message, rest));
        }
    }

    public override warn(message: unknown, ...rest: Array<unknown>): void {
        super.warn(message, ...rest);
        logBuffer.add('app', 'warning', this.describe(message, rest));
    }

    public override error(message: unknown, ...rest: Array<unknown>): void {
        super.error(message, ...rest);
        logBuffer.add('app', 'error', this.describe(message, rest));
    }

    private describe(message: unknown, rest: Array<unknown>): string {
        const context = rest.at(-1);
        return typeof context === 'string' ? `[${context}] ${message}` : String(message);
    }
}
