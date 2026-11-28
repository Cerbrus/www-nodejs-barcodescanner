# 0141. Playing notes jump and fade, rests and connecting lines light with them

- Status: accepted
- Date: 2026-11-29
- Decided by: the owner
- Supersedes: [0140](0140-the-note-that-plays-lights-up.md)

## Context

After trying [0140](0140-the-note-that-plays-lights-up.md) as version 1.2.123, the owner asked for a lit note to jump up a little, for the light to fade out quickly and, if possible, to fade in just before the note sounds. The owner also saw that only notes lit up: rests, beams and the glissando line stayed dark.

## Options weighed

- **What jumps**: the whole drawn note (head, stem, flag, dots and marks), or only its head, which would come loose from its stem.
- **Fade in**: light a note at the moment it sounds, or a little before so the fade ends as the note starts.
- **Timing**: the audio clock alone, or the audio clock minus the delay the device reports on the way to the speaker (`outputLatency`, up to 200 ms on Bluetooth).
- **Connecting lines**: find which notes a beam, tie or glissando line belongs to by where it is drawn, or by a rule per kind.

## Decision

**A lit note jumps up 2 units, about a quarter of a staff space, and turns the accent colour in 60 ms, starting 60 ms before it sounds; it fades back and drops down in 150 ms.** With "reduce motion" on the device, it only changes colour.

- What lights is what is written: a note while its beep sounds, a rest for the time its own written length takes. A short note with a gap after it still goes dark during the gap.
- Beams, ties and glissando lines light and jump with their notes. A tie belongs to the note it starts on, the n-th glissando line to the n-th slide, and a beam to the notes drawn under it. Only notes of one block are ever tied or beamed together, so a lit beam never pulls away from its stems.
- The timing follows what is heard: the audio clock minus the reported delay to the speaker, zero where the browser reports none.

## Consequences

- `soundNotation` returns, per drawn note or rest, when it sounds in milliseconds; the player exposes how far the sound has been heard. The staff lights what is due, so the player knows nothing about the drawing.
- Placing glissando lines by where they are drawn failed in Chrome: the line sits between the noteheads and missed them at some widths. Beams by position, and the rules for ties and glissandos, were checked in Chrome against all 49 built-in sounds at three widths.
