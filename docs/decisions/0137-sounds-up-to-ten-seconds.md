# 0137. A sound lasts at most 10 seconds

- Status: accepted
- Date: 2026-11-28
- Decided by: the owner
- Changes: the length limit of [0020](0020-sounds-from-building-blocks.md), which [0135](0135-passive-buzzer-on-pwm-with-pitch.md) kept; the rest of both records stands

## Context

A sound lasted at most 1 second, a limit from the active buzzer, which had no pitch. With notes and slides ([0135](0135-passive-buzzer-on-pwm-with-pitch.md)) the owner wants room for longer sounds.

## Options weighed

- No limit, with only a technical cap of 60 seconds in the API.
- 5 seconds.
- 10 seconds.

The agent plays sounds one after the other and cannot stop one that plays, so a long sound makes the sound of the next scan wait.

## Decision

**A sound lasts at most 10 seconds.** A block lasts up to 10 seconds; the duration slider has steps up to 1 second as before, then up to 10 seconds. As many blocks as fit, so at most 1000 blocks of the shortest 10 ms.

## Consequences

- The sound of a scan that follows a long sound can come up to 10 seconds late.
- The timeline draws a sound of up to 1 second on a scale of 1 second, as before, and a longer sound on its own length.
