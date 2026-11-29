export const BLOCK_KINDS = ['beep', 'pause', 'trill', 'buzz', 'slide'] as const;
export type BlockKind = (typeof BLOCK_KINDS)[number];

export interface SoundBlock {
    kind: BlockKind;
    ms: number;
    rate?: number;
    hz?: number;
    toHz?: number;
}

export interface SoundStep {
    kind: 'on' | 'off' | 'gate' | 'slide';
    seconds: number;
    hz?: number;
    duty?: number;
    tone?: number;
    toTone?: number;
}

export interface Sound {
    id: string;
    name?: string;
    tune: boolean;
    blocks: Array<SoundBlock>;
    steps: Array<SoundStep>;
}

export interface EventSound {
    event: string;
    soundId: string;
    steps: Array<SoundStep>;
    tunes?: Array<Array<SoundStep>>;
}

export const NO_SOUND = 'none';
export const RANDOM_TUNE = 'random';

export interface SoundNote {
    name: string;
    hz: number;
}

export const MAX_SOUND_MILLISECONDS = 10000;
export const MAX_SOUND_NAME_LENGTH = 40;
export const SOUND_RATES = { trill: { min: 4, max: 40, step: 1 } };
export const BUZZ_RATE = 60;

export const SOUND_NOTES: Array<SoundNote> = [
    { name: 'C6', hz: 1047 },
    { name: 'C♯6', hz: 1109 },
    { name: 'D6', hz: 1175 },
    { name: 'D♯6', hz: 1245 },
    { name: 'E6', hz: 1319 },
    { name: 'F6', hz: 1397 },
    { name: 'F♯6', hz: 1480 },
    { name: 'G6', hz: 1568 },
    { name: 'G♯6', hz: 1661 },
    { name: 'A6', hz: 1760 },
    { name: 'A♯6', hz: 1865 },
    { name: 'B6', hz: 1976 },
    { name: 'C7', hz: 2093 },
    { name: 'C♯7', hz: 2217 },
    { name: 'D7', hz: 2349 },
    { name: 'D♯7', hz: 2489 },
    { name: 'E7', hz: 2637 },
    { name: 'F7', hz: 2794 },
    { name: 'F♯7', hz: 2960 },
    { name: 'G7', hz: 3136 },
    { name: 'G♯7', hz: 3322 },
    { name: 'A7', hz: 3520 },
    { name: 'A♯7', hz: 3729 },
    { name: 'B7', hz: 3951 }
];

export const DEFAULT_NOTE_HZ = 2093;
export const DEFAULT_SLIDE_TO_HZ = 3136;
export const PITCHED_KINDS: ReadonlyArray<BlockKind> = ['beep', 'trill', 'buzz', 'slide'];
