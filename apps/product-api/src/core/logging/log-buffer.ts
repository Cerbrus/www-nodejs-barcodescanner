import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync } from 'fs';
import { dirname } from 'path';

import { LogLevel, LogLine, LogSource } from '@barcodescanner/shared';

const MAX_LINES = 500;
const MAX_FILE_BYTES = 256 * 1024;
const MAX_OLD_FILES = 3;

function readRow(row: string): Array<Omit<LogLine, 'id'>> {
    try {
        const { time, source, level, message } = JSON.parse(row) as LogLine;

        return [{ time, source, level, message }];
    } catch {
        return [];
    }
}

export class LogBuffer {
    private readonly lines: Array<LogLine> = [];
    private nextId = 1;
    private listener?: (line: LogLine) => void;
    private fileBytes = 0;
    private file = '';
    private fileUsable = false;

    public open(file: string): void {
        this.file = file;
        this.fileUsable = true;
        this.restore();
    }

    public add(source: LogSource, level: LogLevel, message: string): void {
        const line = { id: this.nextId++, time: new Date().toISOString(), source, level, message };
        this.lines.push(line);
        if (this.lines.length > MAX_LINES) {
            this.lines.shift();
        }
        this.persist(line);
        this.listener?.(line);
    }

    public latest(limit: number): Array<LogLine> {
        return this.lines.slice(-limit);
    }

    public onLine(listener: (line: LogLine) => void): void {
        this.listener = listener;
    }

    private restore(): void {
        try {
            mkdirSync(dirname(this.file), { recursive: true });
            const text = [`${this.file}.1`, this.file]
                .filter((file) => existsSync(file))
                .map((file) => readFileSync(file, 'utf-8'))
                .join('');
            for (const line of text.split('\n').filter(Boolean).slice(-MAX_LINES).flatMap(readRow)) {
                this.lines.push({ id: this.nextId++, ...line });
            }
            this.fileBytes = existsSync(this.file) ? statSync(this.file).size : 0;
        } catch {
            this.fileUsable = false;
        }
    }

    private persist(line: LogLine): void {
        if (!this.fileUsable) {
            return;
        }

        try {
            const { time, source, level, message } = line;
            const row = `${JSON.stringify({ time, source, level, message })}\n`;
            if (this.fileBytes + Buffer.byteLength(row) > MAX_FILE_BYTES) {
                this.rotate();
            }
            appendFileSync(this.file, row);
            this.fileBytes += Buffer.byteLength(row);
        } catch {
            this.fileUsable = false;
        }
    }

    private rotate(): void {
        rmSync(`${this.file}.${MAX_OLD_FILES}`, { force: true });
        for (let index = MAX_OLD_FILES - 1; index >= 1; index--) {
            if (existsSync(`${this.file}.${index}`)) {
                renameSync(`${this.file}.${index}`, `${this.file}.${index + 1}`);
            }
        }
        renameSync(this.file, `${this.file}.1`);
        this.fileBytes = 0;
    }
}

export const logBuffer = new LogBuffer();
