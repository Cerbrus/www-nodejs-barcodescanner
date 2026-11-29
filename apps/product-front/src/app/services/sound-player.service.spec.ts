import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { Sound, SoundBlock } from '@barcodescanner/shared';

import { ApiService } from './api.service';
import { AUDIO_CONTEXT, SoundPlayerService } from './sound-player.service';

interface FakeOscillator {
    type: string;
    frequency: { setValueAtTime: ReturnType<typeof vi.fn>; exponentialRampToValueAtTime: ReturnType<typeof vi.fn> };
    connect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
}

function fakeContext(): {
    context: AudioContext;
    oscillators: Array<FakeOscillator>;
    gains: Array<ReturnType<typeof vi.fn>>;
    resume: ReturnType<typeof vi.fn>;
} {
    const oscillators: Array<FakeOscillator> = [];
    const gains: Array<ReturnType<typeof vi.fn>> = [];
    const resume = vi.fn(() => Promise.resolve());
    const context = {
        currentTime: 0,
        destination: {},
        resume,
        createOscillator: () => {
            const oscillator: FakeOscillator = {
                type: 'sine',
                frequency: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
                connect: vi.fn(),
                start: vi.fn(),
                stop: vi.fn()
            };
            oscillators.push(oscillator);
            return oscillator;
        },
        createGain: () => {
            const setValueAtTime = vi.fn();
            gains.push(setValueAtTime);
            return { gain: { setValueAtTime }, connect: vi.fn() };
        }
    } as unknown as AudioContext;

    return { context, oscillators, gains, resume };
}

const SOUND: Sound = { id: 'beep', tune: false, blocks: [{ kind: 'beep', ms: 100, hz: 2093 }], steps: [] };

describe('SoundPlayerService', () => {
    const api = { testSound: vi.fn(() => of(undefined)), testSoundBlocks: vi.fn(() => of(undefined)) };
    let audio: ReturnType<typeof fakeContext>;

    const player = (): SoundPlayerService => TestBed.inject(SoundPlayerService);
    const onTimes = (gain: ReturnType<typeof vi.fn>): Array<number> =>
        gain.mock.calls.filter(([value]) => value > 0).map(([, at]) => Math.round(at * 1000));

    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        audio = fakeContext();
        TestBed.configureTestingModule({
            providers: [
                { provide: ApiService, useValue: api },
                { provide: AUDIO_CONTEXT, useValue: () => audio.context }
            ]
        });
    });

    it('plays on the scanner by default, through the API', () => {
        player().playSound(SOUND);
        player().playBlocks(SOUND.blocks);

        expect(player().target()).toBe('scanner');
        expect(api.testSound).toHaveBeenCalledWith('beep');
        expect(api.testSoundBlocks).toHaveBeenCalledWith(SOUND.blocks);
        expect(audio.oscillators).toEqual([]);
    });

    it('remembers on this device where to play', () => {
        player().useTarget('device');

        expect(localStorage.getItem('soundTarget')).toBe('device');
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({ providers: [{ provide: ApiService, useValue: api }] });
        expect(player().target()).toBe('device');
    });

    it('plays on this device as a square wave, each beep at its note, without the API', () => {
        player().useTarget('device');
        player().playBlocks([
            { kind: 'beep', ms: 100, hz: 1568 },
            { kind: 'pause', ms: 50 },
            { kind: 'beep', ms: 200, hz: 2093 }
        ]);

        const [oscillator] = audio.oscillators;
        expect(api.testSoundBlocks).not.toHaveBeenCalled();
        expect(audio.resume).toHaveBeenCalled();
        expect(oscillator.type).toBe('square');
        expect(oscillator.frequency.setValueAtTime.mock.calls.map(([hz]) => hz)).toEqual([1568, 2093]);
        expect(onTimes(audio.gains[0])).toEqual([0, 150]);
        expect(oscillator.start).toHaveBeenCalled();
        expect(oscillator.stop.mock.calls[0][0]).toBeCloseTo(0.35);
    });

    it('glides a slide to its last note, and switches a buzz on and off sixty times a second', () => {
        const blocks: Array<SoundBlock> = [
            { kind: 'slide', ms: 200, hz: 1568, toHz: 3136 },
            { kind: 'buzz', ms: 100, hz: 2093 }
        ];
        player().useTarget('device');
        player().playBlocks(blocks);

        const [oscillator] = audio.oscillators;
        expect(oscillator.frequency.exponentialRampToValueAtTime).toHaveBeenCalledWith(3136, 0.2);
        expect(onTimes(audio.gains[0])).toEqual([0, 200, 217, 233, 250, 267, 283]);
    });

    it('plays as loud as the volume says, and remembers the volume on this device', () => {
        player().useTarget('device');
        player().useVolume(25);
        player().playBlocks([{ kind: 'beep', ms: 100, hz: 2093 }]);

        const loud = audio.gains[0].mock.calls.find(([value]) => value > 0)?.[0] as number;
        expect(loud).toBeCloseTo(0.03);
        expect(localStorage.getItem('soundVolume')).toBe('25');
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({ providers: [{ provide: ApiService, useValue: api }] });
        expect(player().volume()).toBe(25);
    });

    describe('on this device', () => {
        const blocks: Array<SoundBlock> = [
            { kind: 'beep', ms: 100, hz: 1568 },
            { kind: 'pause', ms: 50 },
            { kind: 'beep', ms: 200, hz: 2093 }
        ];
        const clock = (): { currentTime: number; outputLatency?: number } =>
            audio.context as unknown as { currentTime: number; outputLatency?: number };
        const heardMs = (seconds: number): number | undefined => {
            clock().currentTime = seconds;
            vi.advanceTimersToNextFrame();
            const ms = player().position()?.ms;

            return ms === undefined ? undefined : Math.round(ms);
        };

        beforeEach(() => {
            vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
            player().useTarget('device');
        });

        afterEach(() => vi.useRealTimers());

        it('follows how far the sound has played, frame by frame, and lets go at the end', () => {
            player().playBlocks(blocks);

            expect(player().position()).toEqual({ blocks, ms: 0 });
            expect([heardMs(0.12), heardMs(0.34), heardMs(0.36)]).toEqual([120, 340, undefined]);
        });

        it('follows what is heard, after the delay the device reports on its way to the speaker', () => {
            clock().outputLatency = 0.1;
            player().playBlocks(blocks);

            expect([heardMs(0.05), heardMs(0.3), heardMs(0.44), heardMs(0.46)]).toEqual([-50, 200, 340, undefined]);
        });
    });

    it('marks the audio as playback where the browser knows audio sessions, so a mute switch leaves it on', () => {
        const session = { type: 'auto' };
        Object.defineProperty(navigator, 'audioSession', { value: session, configurable: true });
        try {
            player().playSound(SOUND);
            expect(session.type).toBe('auto');

            player().useTarget('device');
            player().playSound(SOUND);
            expect(session.type).toBe('playback');
        } finally {
            Reflect.deleteProperty(navigator, 'audioSession');
        }
    });

    it('follows nothing when the sound plays on the scanner', () => {
        player().playSound(SOUND);

        expect(player().position()).toBeUndefined();
    });

    it('stops a sound that is still playing when the next one starts', () => {
        player().useTarget('device');
        player().playSound(SOUND);
        player().playSound(SOUND);

        expect(audio.oscillators.length).toBe(2);
        expect(audio.oscillators[0].stop).toHaveBeenCalledTimes(2);
    });
});
