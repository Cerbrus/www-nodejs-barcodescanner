# 0135. The buzzer is a passive one on the Pi's PWM, and sounds carry a pitch

- Status: accepted, partly changed by [0136](0136-buzz-is-a-chopped-note.md), [0137](0137-sounds-up-to-ten-seconds.md)
- Date: 2026-11-28
- Decided by: the owner
- Supersedes: [0020](0020-sounds-from-building-blocks.md)

## Context

[0020](0020-sounds-from-building-blocks.md) built sounds from blocks for an active buzzer, which has one fixed pitch, and shelved real tones. On 2026-11-28 the owner found a passive buzzer and tried it on a spare Pi; what that showed is in [buzzer-tones-plan.md](../archive/buzzer-tones-plan.md). In short: a square wave made in software sounds rough, the Pi's own PWM on GPIO 18 gives clean tones, and this buzzer is loudest near 2100 Hz.

## Options weighed

- **The output**: the Pi's PWM, or the software wave with real-time priority. The owner: the software wave "is absolutely not an option".
- **Pitch in the editor**: whole notes with their name, or a slider in hertz.
- **A block without a pitch**: allowed, played at a tone set on the Pi; or a pitch on every block.
- **A slide block**: now, or later.
- **Starter sounds with pitch**: none, added beside the chosen sounds, or added and made the default per event.
- **The code for the active buzzer**: removed, or kept for one release.
- **The order on the server's Pi**: the hardware first, or built on the spare Pi first and swapped at the release.

## Decision

**The buzzer at the scanner is a passive one, driven by the Pi's PWM on GPIO 18.** The hardware agent writes a period and a duty cycle to the PWM files; the processor makes the wave. The buzzer sits behind a transistor on 5 V.

**The active buzzer and the software wave leave the agent.** The PWM output is the only sound output beside `none`. The settings for the old output go with it, and so do `libgpiod` in the agent's image and the GPIO device in the compose file. The output stays pluggable ([0015](0015-sound-feedback-buzzer.md)).

**A beep and a trill have a pitch, always.** It is a whole note from C6 (1047 Hz) to B7 (3951 Hz), shown in the editor with its name and its hertz. A migration gives every block that exists C7 (2093 Hz), where this buzzer is loudest. There is no block without a pitch and no default tone as a setting.

**A slide is a new block**: it glides from one note to another over its length.

**A buzz stays what it is**: it has a rate and no pitch, and plays as a low tone at that rate.

**New starter sounds with pitch are added and become the default per event.** Which sound goes with which event is chosen by ear on the spare Pi before the migration is written. An event for which the owner chose a sound keeps it.

**The hardware goes first.** The server's Pi gets the PWM overlay and the passive buzzer before the new version is built. Until that version lands the scanner is silent; the owner is not scanning in that time.

The rest of [0020](0020-sounds-from-building-blocks.md) stands: sounds are built from blocks, last at most 1 second, are kept as named presets, and a preset in use cannot be deleted.

## Consequences

- The sounds are tuned to this buzzer. Another buzzer with another loudest pitch means changing the sounds by hand.
- The server's Pi needs the line `dtoverlay=pwm,pin=18,func=2` in its `config.txt` and a restart, once. A Pi without it has no sound; the agent logs that once and carries on, as with a buzzer it cannot open.
- The agent's container gets the processor's PWM folder, writable, in place of `/dev/gpiochip0`. That this works from inside a container is proven on the spare Pi before anything is built.
- The analogue sound output of a Pi 3 uses the same PWM part. The server plays no sound through it.
- A Pi with an active buzzer is no longer supported.
