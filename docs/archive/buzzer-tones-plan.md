# Findings and proposal: real tones at the scanner

"Real tones at the scanner" was shelved on 2026-11-15 ([0020](../decisions/0020-sounds-from-building-blocks.md)): the buzzer in use was an active one, with one fixed pitch. On 2026-11-28 the owner found a passive buzzer. This is what a test on a spare Pi showed that day, and a proposal for what to build. The owner chose that day ([0135](../decisions/0135-passive-buzzer-on-pwm-with-pitch.md)); what differs from the proposal is under "What the owner chose". Built that day; how far it is stands under "Order of work".

## What the test showed

A spare Raspberry Pi 3B+ with the same system as the server (Debian 13, 64-bit), the passive buzzer on GPIO 18 and four push buttons that each play a sound.

**The buzzer needs a transistor.** A passive buzzer is a coil of a few tens of ohms and draws more than a GPIO pin may give. It sits between 5 V and the collector of an NPN transistor (BC337 or BC547), with a resistor of 100 Ω in series and a diode across it, stripe to 5 V. GPIO 18 drives the base through 470 Ω to 1 kΩ, the emitter goes to ground. The pin is low at rest, so no current flows between sounds, and the pin's own pull-down keeps the buzzer silent while the Pi starts.

**A square wave made in software sounds rough.** That is how the agent drives a passive buzzer today: Python switches the pin itself, and each time the system does something else in between, half a wave comes out too long. Every sound had it, short beeps too.

**The Pi's own PWM gives clean tones.** GPIO 18 can be handed to the PWM part of the processor (`dtoverlay=pwm,pin=18,func=2`). The agent then writes a period and a duty cycle to `/sys/class/pwm/pwmchip0/pwm0` and the hardware makes the wave. Same buttons, same sounds: "much, much better" (owner). It costs no processor time while a sound plays.

**This buzzer is loudest at 2100 Hz.** A sweep from 1500 to 3000 Hz in steps of 100 Hz peaked clearly at one step. A few hundred hertz away the sound is much softer. The agent's fixed tone for a passive buzzer is 2400 Hz (`PASSIVE_TONE_HZ`), which is off the peak. The peak differs per buzzer, so it is a setting, not a constant.

What that says:

- Pitch works, and with it melodies of two or three notes, rising and falling sounds, and a soft or a loud sound without any extra part: near 2100 Hz is loud, away from it is soft.
- The useful range is about an octave, 1500 to 3000 Hz. Notes outside it play, but soft.
- Pitch is only worth building together with the hardware PWM. With the software wave the tones are there but rough.

Not tested: the PWM files from inside the agent's container. The test ran on the system itself.

## Proposal

Pitch on the blocks that make sound, and a second output in the agent that uses the Pi's PWM.

1. **A block gets an optional pitch.** `SoundBlock` in `libs/shared` gets `hz?: number` on `beep` and `trill`; `SOUND_PITCH` holds the range, 1000 to 4000 Hz. A block without a pitch plays at the buzzer's own tone, so every sound that exists keeps working and keeps its sound. The blocks are stored as text in the `sound` table, so no change to the table.
2. **A step carries the pitch.** `SoundStep` gets `tone?: number` beside `hz`, which already is the rate of a gate. `toSteps` passes it on, `soundProblem` checks the range, `cleanBlocks` keeps `hz` where it belongs.
3. **The editor** shows a pitch slider on a beep and a trill, in whole notes from C6 (1047 Hz) to B7 (3951 Hz), with the note and the hertz beside it and a "no pitch" position at the start. The timeline draws a block higher or lower by its pitch.
4. **The agent gets a `PwmBuzzer` class next to `Buzzer`**, chosen with `FEEDBACK_OUTPUT=pwm`. It writes the period, the duty cycle and on or off to the PWM files, and nothing else: no `gpiod`, no loop that waits. `BUZZER_TONE_HZ` (default 2100) is the tone of a block without a pitch, and replaces `PASSIVE_TONE_HZ`. A buzz block (100 to 1000 times a second) becomes a low tone at that rate.
5. **`Buzzer` stays as it is**, for an active buzzer and for a passive one on a Pi without the overlay. It plays a block's pitch too when `BUZZER_TYPE=passive`, with the rough software wave; an active buzzer ignores the pitch.
6. **On the Pi**: `install.sh` adds the overlay line to `/boot/firmware/config.txt`; it takes effect after a restart of the Pi, once. The compose file gives the agent's container the PWM folder of the processor, writable. The analogue sound output of a Pi 3 uses the same PWM part; the server plays no sound through it. `docs/deployment.md` gets the wiring.
7. **Tests**: the rules in the API (range, steps), the editor and the timeline in Vitest, and the agent with a folder that stands in for the PWM files, as the fake GPIO line does today.
8. **Before building**: prove on the spare Pi that the agent's container can write the PWM files with the mount of step 6. If it cannot without more rights than the container has now, the choice of output comes back to the owner.

## What the owner chose

- **The output**: the Pi's PWM. The software wave "is absolutely not an option", and the active buzzer goes.
- **Pitch in the editor**: whole notes with their name.
- **A slide block**: built now.
- **New starter sounds**: added, and made the default per event.
- **The server's Pi**: the hardware first, then the build. The scanner is silent until the new version lands; the owner is not scanning in that time.

What that changes in the proposal:

- **Every beep and trill has a pitch** (step 1 and 3). There is no block without one and no "no pitch" position on the slider; a migration gives every block that exists C7 (2093 Hz). `BUZZER_TONE_HZ` of step 4 is not built.
- **`Buzzer` goes** (step 5), with `BUZZER_TYPE`, `BUZZER_ACTIVE_LOW`, `GPIO_CHIP`, `libgpiod` in the agent's image and `/dev/gpiochip0` in the compose file. `PwmBuzzer` is the only sound output beside `none`, so `FEEDBACK_OUTPUT` keeps its two values, `none` and `buzzer`.
- **A slide block** joins the four: a start note and an end note, and a step of its own for the agent, which moves the pitch every 10 ms.
- **The starter sounds and the sound per event** are chosen by ear on the spare Pi before their migration is written.

## Order of work

1. On the spare Pi: prove that the agent's container can write the PWM files (step 8 of the proposal). Done 2026-11-28 18:37: a plain `debian:trixie-slim` container with no extra rights, and only the folder `/sys/devices/platform/soc/3f20c000.pwm/pwm/pwmchip0` mounted at the same path, exported a channel, set its period and duty cycle and played a tone. The rest of `/sys` stayed read-only for it.
2. On the server's Pi: the overlay line (added 2026-11-28 18:40) and the passive buzzer with its transistor. Done 2026-11-28 19:08, by the owner; the Pi started with the overlay. The agent of the version before this one still took GPIO 18 as a plain output at its start, which takes the pin away from the PWM, so after the release the pin is handed back once with `sudo pinctrl set 18 a5`. The agent of this version never touches the pin, so a later start of the Pi needs nothing.
3. Build: the shared types, the rules and the migration in the API, the editor and the timeline, the agent, the tests, the documents. Done 2026-11-28 19:12. The agent's container gets the PWM folder through the setting `BUZZER_PWM_FOLDER`; with that setting empty the agent runs without sound, so a Pi without the overlay still scans.
4. Release, then `BUZZER_PWM_FOLDER` and `FEEDBACK_OUTPUT=buzzer` on the server's Pi, and the pin handed back to the PWM.
5. The starter sounds, by ear, on the sounds page. They were written without a buzzer to hear them on: the spare Pi was put away before they existed.

Released 2026-11-28 19:16 as 1.2.111; the buzzer on the server's Pi has played since 19:17, with the pin handed back to the PWM.

## After the release

The owner found the same evening that a buzz could not be heard: as a low tone of 100 to 1000 Hz it lies far below what this buzzer can do. Tried by ear on the scanner, a buzz turned out to be a note switched on and off 50 to 80 times a second, and the owner wanted its note to choose, not its rate ([0136](../decisions/0136-buzz-is-a-chopped-note.md)). A buzz now has a note and a fixed rate of 60 a second.

Also learned: the pin was not safe from the agent of the version before, as step 2 says, and adding `BUZZER_PWM_FOLDER` to `.env` restarts the app's container too, since both containers read that file.

Notes in a row need silence between them on this buzzer: two G's with 40 ms between them sounded as one note. Staccato, half of each beat sound and half silence, came out best by ear ("staccato seems to work well for this buzzer"), and the preset "Shave and a haircut" (C7 G6 G6 A6 G6, rest, B6 C7 at 150 beats a minute) is written that way.

Low notes are unclear on this buzzer too. Of nine tunes tried by ear ([0138](../decisions/0138-random-tune-at-start.md)), the four with notes from C♯6 to G6 and notes of 60 to 80 ms sounded unclear; played higher, with the lowest notes near C7 and notes of at least 80 ms, all four were clear. The tunes that sat at C7 and above were clear at once.

"Shave and a haircut" had the same problem in daily use: in C its middle notes (G6, A6) were barely heard. It moved up to E, lowest note B6, the same evening. The Turkish March was wrong from bar 3 on, written from memory; it was rewritten from the score on Wikipedia, with its whole first section of eight bars, the four-note runs connected and the grace notes played on the beat. On 2026-11-29 the owner reviewed the other tunes by ear; what changed is in [0138](../decisions/0138-random-tune-at-start.md), and Close Encounters was dropped. A buzz at the end of a melody did not fit; a slow trill does.

The new starter sounds by ear and the look of the editor on a phone were checked by the owner on 2026-11-29.
