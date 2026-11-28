import {
    BLOCK_KINDS,
    BUZZ_RATE,
    MAX_SOUND_MILLISECONDS,
    NO_SOUND,
    PITCHED_KINDS,
    RANDOM_TUNE,
    SOUND_NOTES,
    SOUND_RATES,
    SoundBlock,
    SoundStep
} from '@barcodescanner/shared';

export const FEEDBACK_EVENTS = [
    'added',
    'incremented',
    'needs_name',
    'recipe',
    'recipe_partial',
    'ignored',
    'held',
    'error',
    'updated',
    'started'
] as const;
export type FeedbackEvent = (typeof FEEDBACK_EVENTS)[number];

export const MIN_BLOCK_MILLISECONDS = 10;
export const MAX_BLOCKS = MAX_SOUND_MILLISECONDS / MIN_BLOCK_MILLISECONDS;
export const MAX_NAME_LENGTH = 40;
const GATE_DUTY = 50;

export const DEFAULT_SOUND_IDS: Record<FeedbackEvent, string> = {
    added: 'chirp',
    incremented: 'chirpTwice',
    needs_name: 'question',
    recipe: 'tune',
    recipe_partial: 'tuneDown',
    ignored: NO_SOUND,
    held: 'fall',
    error: 'siren',
    updated: 'fanfare',
    started: RANDOM_TUNE
};

export const FALLBACK_EVENTS: Partial<Record<FeedbackEvent, FeedbackEvent>> = {
    recipe: 'added',
    recipe_partial: 'needs_name'
};

const isNote = (hz?: number): boolean => SOUND_NOTES.some((note) => note.hz === hz);

function blockProblem(block: SoundBlock, index: number): string | undefined {
    const at = `block ${index + 1}`;
    if (!BLOCK_KINDS.includes(block.kind)) {
        return `${at} has an unknown kind`;
    }
    if (!Number.isInteger(block.ms) || block.ms < MIN_BLOCK_MILLISECONDS || block.ms % MIN_BLOCK_MILLISECONDS) {
        return `${at} must last a whole number of ${MIN_BLOCK_MILLISECONDS} ms steps`;
    }
    if (block.kind === 'trill') {
        const { min, max } = SOUND_RATES.trill;
        if (!Number.isInteger(block.rate) || (block.rate ?? 0) < min || (block.rate ?? 0) > max) {
            return `${at} needs a rate from ${min} to ${max} a second`;
        }
    }
    if (PITCHED_KINDS.includes(block.kind) && !isNote(block.hz)) {
        return `${at} needs a note from ${SOUND_NOTES[0].name} to ${SOUND_NOTES[SOUND_NOTES.length - 1].name}`;
    }
    if (block.kind === 'slide' && (!isNote(block.toHz) || block.toHz === block.hz)) {
        return `${at} needs another note to slide to`;
    }

    return undefined;
}

export function soundProblem(blocks: Array<SoundBlock>): string | undefined {
    if (!blocks.some((block) => block.kind !== 'pause')) {
        return 'a sound needs at least one block that makes sound';
    }
    if (blocks.length > MAX_BLOCKS) {
        return `a sound has at most ${MAX_BLOCKS} blocks`;
    }
    if (blocks.reduce((total, block) => total + block.ms, 0) > MAX_SOUND_MILLISECONDS) {
        return `a sound lasts at most ${MAX_SOUND_MILLISECONDS} ms`;
    }

    return blocks.map(blockProblem).find((problem) => problem);
}

export function toSteps(blocks: Array<SoundBlock>): Array<SoundStep> {
    return blocks.map(({ kind, ms, rate, hz, toHz }): SoundStep => {
        const seconds = ms / 1000;
        if (kind === 'beep') {
            return { kind: 'on', seconds, tone: hz };
        }
        if (kind === 'pause') {
            return { kind: 'off', seconds };
        }
        if (kind === 'slide') {
            return { kind: 'slide', seconds, tone: hz, toTone: toHz };
        }
        if (kind === 'trill') {
            return { kind: 'gate', hz: rate, duty: GATE_DUTY, seconds, tone: hz };
        }

        return { kind: 'gate', hz: BUZZ_RATE, duty: GATE_DUTY, seconds, tone: hz };
    });
}

export function cleanBlocks(blocks: Array<SoundBlock>): Array<SoundBlock> {
    return blocks.map(({ kind, ms, rate, hz, toHz }): SoundBlock => {
        if (kind === 'beep') {
            return { kind, ms, hz };
        }
        if (kind === 'trill') {
            return { kind, ms, rate, hz };
        }
        if (kind === 'slide') {
            return { kind, ms, hz, toHz };
        }

        return kind === 'buzz' ? { kind, ms, hz } : { kind, ms };
    });
}
