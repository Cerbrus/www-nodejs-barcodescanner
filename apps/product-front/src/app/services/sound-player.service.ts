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
const VOLUME = 0.06;
const GATE_DUTY = 0.5;

interface Scheduled {
    oscillator: OscillatorNode;
    gain: GainNode;
}

@Injectable({ providedIn: 'root' })
export class SoundPlayerService {
    public readonly target = signal<PlayTarget>(this.storedTarget());

    private readonly api = inject(ApiService);
    private readonly createContext = inject(AUDIO_CONTEXT);
    private context?: AudioContext;
    private playing?: OscillatorNode;

    public useTarget(target: PlayTarget): void {
        this.target.set(target);
        localStorage.setItem(TARGET_STORAGE_KEY, target);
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
        this.context ??= this.createContext();
        void this.context.resume();
        this.playing?.stop();

        const { oscillator, gain } = this.prepare(this.context);
        let at = this.context.currentTime;
        for (const block of blocks) {
            this.schedule({ oscillator, gain }, block, at);
            at += block.ms / 1000;
        }
        gain.gain.setValueAtTime(0, at);
        oscillator.start();
        oscillator.stop(at);
        this.playing = oscillator;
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
                gain.gain.setValueAtTime(VOLUME, at + beat / rate);
                gain.gain.setValueAtTime(0, at + (beat + GATE_DUTY) / rate);
            }
            return;
        }

        gain.gain.setValueAtTime(VOLUME, at);
        gain.gain.setValueAtTime(0, at + seconds);
    }

    private storedTarget(): PlayTarget {
        const stored = localStorage.getItem(TARGET_STORAGE_KEY);

        return PLAY_TARGETS.find((target) => target === stored) ?? 'scanner';
    }
}
