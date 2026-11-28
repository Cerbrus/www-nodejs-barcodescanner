import { DEFAULT_NOTE_HZ, SOUND_NOTES, SoundBlock } from '@barcodescanner/shared';

interface IndexedBlock {
    block: SoundBlock;
    index: number;
}

interface StaffEvent {
    ms: number;
    block?: SoundBlock;
    index?: number;
}

interface Written {
    text: string;
    symbols: number;
}

export interface SoundNotation {
    abc: string;
    notesOfBlock: Array<Array<number>>;
}

interface WrittenPitch {
    letter: string;
    sharp: boolean;
}

type Accidentals = Map<string, boolean>;

const HEADER = ['X:1', 'M:none', 'L:1/32', 'K:C'];
const WRITTEN_OCTAVES_BELOW_SOUND = 2;
const LOWERCASE_OCTAVE = 5;

const MERGE_TOLERANCE_MS = 15;
const LEGATO_GAP_SHARE = 0.1;

const QUARTER_NOTE_VALUE = 4;
const THIRTY_SECONDS_PER_QUARTER = 8;
const FASTEST_QUARTER_MS = 300;
const SLOWEST_QUARTER_MS = 1200;
const SHORTEST_EVENT_SPLITS = [1, 2, 3, 4];
const SHORTEST_UNIT_AS = [8, 16];

const NOTE_VALUES = [32, 24, 16, 12, 8, 6, 4, 3, 2, 1];
const SLIDE_END_SHARE = 1 / 4;
const MAX_TREMOLO_SLASHES = 3;

function beepWithPause({ block, index }: IndexedBlock, pauseMs: number): Array<StaffEvent> {
    if (pauseMs >= block.ms - MERGE_TOLERANCE_MS) {
        const leftOver = pauseMs - block.ms;

        return leftOver > MERGE_TOLERANCE_MS
            ? [{ ms: block.ms * 2, block, index }, { ms: leftOver }]
            : [{ ms: block.ms + pauseMs, block, index }];
    }
    if (pauseMs <= block.ms * LEGATO_GAP_SHARE) {
        return [{ ms: block.ms + pauseMs, block, index }];
    }

    return [{ ms: block.ms, block, index }, { ms: pauseMs }];
}

function staffEvents(blocks: Array<IndexedBlock>): Array<StaffEvent> {
    const events: Array<StaffEvent> = [];
    let at = 0;
    while (at < blocks.length) {
        const current = blocks[at];
        const next = blocks[at + 1];
        if (current.block.kind === 'beep' && next?.block.kind === 'pause') {
            events.push(...beepWithPause(current, next.block.ms));
            at += 2;
        } else {
            events.push(
                current.block.kind === 'pause' ? { ms: current.block.ms } : { ms: current.block.ms, ...current }
            );
            at += 1;
        }
    }

    return events;
}

const thirtySecondsOf = (ms: number, quarterMs: number): number =>
    Math.max(1, Math.round((ms * THIRTY_SECONDS_PER_QUARTER) / quarterMs));

const errorsAt = (lengths: Array<number>, quarterMs: number): Array<number> =>
    lengths.map((ms) => Math.abs(ms - (thirtySecondsOf(ms, quarterMs) * quarterMs) / THIRTY_SECONDS_PER_QUARTER));

const fitsAt = (lengths: Array<number>, quarterMs: number): boolean =>
    Math.max(...errorsAt(lengths, quarterMs)) <= MERGE_TOLERANCE_MS;

const totalErrorAt = (lengths: Array<number>, quarterMs: number): number =>
    errorsAt(lengths, quarterMs).reduce((sum, error) => sum + error, 0);

const distanceToTempoRange = (quarterMs: number): number =>
    Math.max(FASTEST_QUARTER_MS / quarterMs, quarterMs / SLOWEST_QUARTER_MS, 1);

const leastBy = (candidates: Array<number>, measure: (quarterMs: number) => number): number =>
    candidates.reduce((best, candidate) => (measure(candidate) < measure(best) ? candidate : best));

const lengthText = (thirtySeconds: number): string => (thirtySeconds === 1 ? '' : String(thirtySeconds));

function quarterCandidates(shortestMs: number): Array<number> {
    const candidates = SHORTEST_EVENT_SPLITS.flatMap((split) =>
        SHORTEST_UNIT_AS.map((noteValue) => ((shortestMs / split) * noteValue) / QUARTER_NOTE_VALUE)
    );

    return candidates.filter((candidate, index) => candidates.indexOf(candidate) === index);
}

function quarterMsFor(lengths: Array<number>): number {
    const candidates = quarterCandidates(Math.min(...lengths));
    const inTempoRange = candidates.filter((quarterMs) => distanceToTempoRange(quarterMs) === 1);
    if (inTempoRange.length) {
        return (
            inTempoRange.find((quarterMs) => fitsAt(lengths, quarterMs)) ??
            leastBy(inTempoRange, (quarterMs) => totalErrorAt(lengths, quarterMs))
        );
    }
    const fitting = candidates.filter((quarterMs) => fitsAt(lengths, quarterMs));

    return leastBy(fitting.length ? fitting : candidates, distanceToTempoRange);
}

function noteValuesOf(thirtySeconds: number): Array<number> {
    const values: Array<number> = [];
    let left = thirtySeconds;
    while (left > 0) {
        const value = NOTE_VALUES.find((candidate) => candidate <= left) ?? 1;
        values.push(value);
        left -= value;
    }

    return values;
}

function writtenPitchOf(hz = DEFAULT_NOTE_HZ): WrittenPitch {
    const note =
        SOUND_NOTES.find((candidate) => candidate.hz === hz) ??
        SOUND_NOTES.reduce((best, candidate) =>
            Math.abs(candidate.hz - hz) < Math.abs(best.hz - hz) ? candidate : best
        );
    const [, name, sharp, octave] = /^([A-G])(♯?)(\d)$/.exec(note.name) ?? ['', 'C', '', '6'];
    const written = Number(octave) - WRITTEN_OCTAVES_BELOW_SOUND;
    const letter =
        written >= LOWERCASE_OCTAVE
            ? name.toLowerCase() + "'".repeat(written - LOWERCASE_OCTAVE)
            : name + ','.repeat(LOWERCASE_OCTAVE - 1 - written);

    return { letter, sharp: sharp === '♯' };
}

function accidentalFor(pitch: WrittenPitch, accidentals: Accidentals): string {
    const wasSharp = accidentals.get(pitch.letter) ?? false;
    accidentals.set(pitch.letter, pitch.sharp);
    if (pitch.sharp === wasSharp) {
        return '';
    }

    return pitch.sharp ? '^' : '=';
}

function tremoloSlashes(rate: number, quarterMs: number): string {
    const repeatsPerQuarter = (rate * quarterMs) / 1000;
    const slashes = Math.min(MAX_TREMOLO_SLASHES, Math.max(1, Math.round(Math.log2(repeatsPerQuarter))));

    return `!${'/'.repeat(slashes)}!`;
}

function soundingMark(block: SoundBlock, quarterMs: number): string {
    if (block.kind === 'trill') {
        return tremoloSlashes(block.rate ?? 1, quarterMs);
    }

    return block.kind === 'buzz' ? '!style=x!' : '';
}

interface TiedNote {
    pitch: WrittenPitch;
    thirtySeconds: number;
    mark: string;
    first?: string;
}

function tiedNote(note: TiedNote, accidentals: Accidentals): Written {
    const accidental = accidentalFor(note.pitch, accidentals);
    const values = noteValuesOf(note.thirtySeconds);
    const text = values
        .map((value, index) => {
            const first = index === 0;

            return [
                first ? (note.first ?? '') : '',
                note.mark,
                first ? accidental : '',
                note.pitch.letter,
                lengthText(value)
            ].join('');
        })
        .join('-');

    return { text, symbols: values.length };
}

function slideNotes(block: SoundBlock, thirtySeconds: number, accidentals: Accidentals): Written {
    const endValue =
        NOTE_VALUES.find((value) => value <= Math.max(1, Math.floor(thirtySeconds * SLIDE_END_SHARE))) ?? 1;
    const startValue = Math.max(1, thirtySeconds - endValue);
    const start = tiedNote(
        { pitch: writtenPitchOf(block.hz), thirtySeconds: startValue, mark: '', first: '!glissando(!' },
        accidentals
    );
    const end = tiedNote(
        { pitch: writtenPitchOf(block.toHz), thirtySeconds: endValue, mark: '', first: '!glissando)!' },
        accidentals
    );

    return { text: `${start.text} ${end.text}`, symbols: start.symbols + end.symbols };
}

function eventText(event: StaffEvent, quarterMs: number, accidentals: Accidentals): Written {
    const thirtySeconds = thirtySecondsOf(event.ms, quarterMs);
    const block = event.block;
    if (!block) {
        const values = noteValuesOf(thirtySeconds);

        return { text: values.map((value) => `z${lengthText(value)}`).join(' '), symbols: values.length };
    }
    if (block.kind === 'slide') {
        return slideNotes(block, thirtySeconds, accidentals);
    }

    return tiedNote(
        {
            pitch: writtenPitchOf(block.hz),
            thirtySeconds,
            mark: soundingMark(block, quarterMs)
        },
        accidentals
    );
}

export function soundNotation(blocks: Array<SoundBlock>): SoundNotation {
    const notesOfBlock = blocks.map((): Array<number> => []);
    const events = staffEvents(blocks.map((block, index) => ({ block, index })).filter(({ block }) => block.ms > 0));
    if (!events.length) {
        return { abc: HEADER.join('\n'), notesOfBlock };
    }
    const quarterMs = quarterMsFor(events.map((event) => event.ms));
    const accidentals: Accidentals = new Map();
    let drawn = 0;
    const body = events.map((event) => {
        const written = eventText(event, quarterMs, accidentals);
        if (event.index !== undefined) {
            notesOfBlock[event.index] = Array.from({ length: written.symbols }, (_, offset) => drawn + offset);
        }
        drawn += written.symbols;

        return written.text;
    });

    return { abc: [...HEADER, body.join(' ')].join('\n'), notesOfBlock };
}
