# 0140. The note that plays lights up

- Status: superseded by [0141](0141-playing-notes-jump-and-fade.md)
- Date: 2026-11-29
- Decided by: the owner asked for it as an idea on 2026-11-28; the details below were chosen while building it and wait for the owner's look

## Context

Since [0139](0139-sounds-shown-as-sheet-music.md) every sound is drawn as sheet music. The owner wanted to see on the staff which note sounds while a sound plays. abcjs numbers every drawn note and rest of a line in order (`abcjs-n0`, `abcjs-n1`, …), and the player schedules every block on the Web Audio clock, so both ends were there; what was missing was which drawn notes belong to which block, because the notation merges a beep with its pause, ties a long length over several notes and draws a slide as two.

## Options weighed

- **Where**: only when the sound plays on the device, or also on the scanner.
- **What lights**: the sounding notes only, or the rests too.
- **Which staffs**: only the one whose button was pressed, or every staff of the sound that plays.

## Decision

**While a sound plays on the device, the notes of the block that sounds light up in the accent colour**, on every staff that shows that sound: its row, its event row and the editor.

- Only on the device. For the scanner the app cannot know when the buzzer starts: the sound goes through the API and the agent with an unknown delay.
- Only notes light, never rests: a pause sounds nothing. A staccato note goes dark again for the rest of its written length.
- Every drawn part of a block lights together: the tied notes of a long beep, both notes of a slide.

## Consequences

- `soundNotation` returns, beside the ABC text, the drawn notes of each block. That the numbering matches abcjs was checked in Chrome for all 49 built-in sounds; a browser test plays a tune and waits for a lit note.
- `SoundPlayerService` follows the playing block with `requestAnimationFrame` and the audio clock, and exposes it as a signal; nothing changes for the API or the agent.
