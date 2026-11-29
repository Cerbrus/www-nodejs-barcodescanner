import { Injectable, InjectionToken, inject, signal } from '@angular/core';

import { BUZZ_RATE, DEFAULT_NOTE_HZ, Sound, SoundBlock } from '@barcodescanner/shared';

import { ApiService } from './api.service';

export const PLAY_TARGETS = ['scanner', 'device'] as const;
export type PlayTarget = (typeof PLAY_TARGETS)[number];

export const AUDIO_CONTEXT = new InjectionToken<() => AudioContext>('AUDIO_CONTEXT', {
    providedIn: 'root',
    factory: () => (): AudioContext => new AudioContext()
});

const TARGET_STORAGE_KEY = 'soundTarget';
const VOLUME_STORAGE_KEY = 'soundVolume';
const DEFAULT_VOLUME = 50;
const LOUDEST = 0.12;
const GATE_DUTY = 0.5;

interface Scheduled {
    oscillator: OscillatorNode;
    gain: GainNode;
}

export interface PlayPosition {
    blocks: Array<SoundBlock>;
    ms: number;
}

const playThroughMuteSwitch = (): void => {
    const session = (navigator as Partial<Record<'audioSession', { type: string }>>).audioSession;
    if (session) {
        session.type = 'playback';
    }
};

const heardAt = (context: AudioContext): number =>
    context.currentTime - ((context as Partial<Pick<AudioContext, 'outputLatency'>>).outputLatency ?? 0);

@Injectable({ providedIn: 'root' })
export class SoundPlayerService {
    public readonly target = signal<PlayTarget>(this.storedTarget());
    public readonly volume = signal(this.storedVolume());
    public readonly position = signal<PlayPosition | undefined>(undefined);

    private readonly api = inject(ApiService);
    private readonly createContext = inject(AUDIO_CONTEXT);
    private context?: AudioContext;
    private oscillator?: OscillatorNode;
    private frame?: number;

    public useTarget(target: PlayTarget): void {
        this.target.set(target);
        localStorage.setItem(TARGET_STORAGE_KEY, target);
    }

    public useVolume(volume: number): void {
        this.volume.set(volume);
        localStorage.setItem(VOLUME_STORAGE_KEY, String(volume));
    }

    public playSound(sound: Sound): void {
        if (this.target() === 'device') {
            this.playHere(sound.blocks);
        } else {
            this.api.testSound(sound.id).subscribe();
        }
    }

    public playBlocks(blocks: Array<SoundBlock>): void {
        if (this.target() === 'device') {
            this.playHere(blocks);
        } else {
            this.api.testSoundBlocks(blocks).subscribe();
        }
    }

    private playHere(blocks: Array<SoundBlock>): void {
        playThroughMuteSwitch();
        this.context ??= this.createContext();
        void this.context.resume();
        this.oscillator?.stop();

        const { oscillator, gain } = this.prepare(this.context);
        const start = this.context.currentTime;
        let at = start;
        for (const block of blocks) {
            this.schedule({ oscillator, gain }, block, at);
            at += block.ms / 1000;
        }
        gain.gain.setValueAtTime(0, at);
        oscillator.start();
        oscillator.stop(at);
        this.oscillator = oscillator;
        this.follow(this.context, blocks, start, at);
    }

    private follow(context: AudioContext, blocks: Array<SoundBlock>, start: number, end: number): void {
        if (this.frame !== undefined) {
            cancelAnimationFrame(this.frame);
        }
        const step = (): void => {
            const heard = heardAt(context);
            if (heard >= end) {
                this.frame = undefined;
                this.position.set(undefined);
                return;
            }
            this.position.set({ blocks, ms: (heard - start) * 1000 });
            this.frame = requestAnimationFrame(step);
        };
        step();
    }

    private prepare(context: AudioContext): Scheduled {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = 'square';
        gain.gain.setValueAtTime(0, context.currentTime);
        oscillator.connect(gain);
        gain.connect(context.destination);

        return { oscillator, gain };
    }

    private schedule({ oscillator, gain }: Scheduled, block: SoundBlock, at: number): void {
        const seconds = block.ms / 1000;
        const hz = block.hz ?? DEFAULT_NOTE_HZ;
        const loudness = (LOUDEST * this.volume()) / 100;
        if (block.kind === 'pause') {
            gain.gain.setValueAtTime(0, at);
            return;
        }

        oscillator.frequency.setValueAtTime(hz, at);
        if (block.kind === 'slide') {
            oscillator.frequency.exponentialRampToValueAtTime(block.toHz ?? hz, at + seconds);
        }
        if (block.kind === 'trill' || block.kind === 'buzz') {
            const rate = block.kind === 'buzz' ? BUZZ_RATE : (block.rate ?? 1);
            const beats = Math.max(1, Math.round(seconds * rate));
            for (let beat = 0; beat < beats; beat++) {
                gain.gain.setValueAtTime(loudness, at + beat / rate);
                gain.gain.setValueAtTime(0, at + (beat + GATE_DUTY) / rate);
            }
            return;
        }

        gain.gain.setValueAtTime(loudness, at);
        gain.gain.setValueAtTime(0, at + seconds);
    }

    private storedVolume(): number {
        const stored = Number(localStorage.getItem(VOLUME_STORAGE_KEY) ?? DEFAULT_VOLUME);

        return Number.isFinite(stored) ? Math.min(100, Math.max(0, stored)) : DEFAULT_VOLUME;
    }

    private storedTarget(): PlayTarget {
        const stored = localStorage.getItem(TARGET_STORAGE_KEY);

        return PLAY_TARGETS.find((target) => target === stored) ?? 'scanner';
    }
}
