# 0136. A buzz is a note chopped 60 times a second

- Status: accepted
- Date: 2026-11-28
- Decided by: the owner
- Changes: the buzz of [0135](0135-passive-buzzer-on-pwm-with-pitch.md); the rest of that record stands

## Context

[0135](0135-passive-buzzer-on-pwm-with-pitch.md) kept the buzz as a block with a rate of 100 to 1000 a second and no pitch, played as a low tone at that rate. On the passive buzzer that cannot be heard: it is loudest near 2100 Hz and nearly silent that low. The owner noticed it the evening of the release, in the two sounds of his own that hold a buzz.

Tried by ear on the scanner's buzzer that evening:

- Short pulses from the PWM at the rate, so the buzzer rings at its own pitch: no buzz.
- A note switched on and off by the agent, at 500, 300, 200, 150 and 100 a second: no buzz. The buzzer smears the chops into a tone.
- The same at 50 to 80 a second: a buzz, at every one of them.

## Options weighed

- A rate slider from 50 to 80.
- One fixed rate and a note per buzz. The owner: "I don't think I want to vary the buzz in rate, I'd want to vary it in tone."

## Decision

**A buzz is a note switched on and off 60 times a second.** It has a note like a beep, chosen with the same slider, and no rate. A migration gives every buzz that exists C7 and takes its rate away.

## Consequences

- A trill and a buzz are the same thing for the agent: a note switched on and off. A trill does it 4 to 40 times a second, set by the owner; a buzz 60 times, fixed.
- The agent does the switching itself, on a fixed schedule from the start of the block, so a slow write does not shift the beat. At 60 a second it reached the rate exactly on the server's Pi.
- The PWM still makes the note; only the on and off come from the agent.
