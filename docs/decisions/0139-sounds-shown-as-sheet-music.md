# 0139. Sounds are shown as sheet music

- Status: accepted
- Date: 2026-11-28
- Decided by: the owner

## Context

Since [0020](0020-sounds-from-building-blocks.md) a sound is drawn as a waveform: a sine for a beep, bursts for a trill, a sawtooth for a buzz. With notes ([0135](0135-passive-buzzer-on-pwm-with-pitch.md)) and tunes ([0138](0138-random-tune-at-start.md)) a sound is music, and the owner wants to see it as such. What it takes was looked into on 2026-11-28; the main findings:

- A sound is stored in milliseconds, not note values. The built-in tunes are staccato: a beep of half a beat and a pause for the rest. 25 of the 30 built-in tunes turn into plain note values without any error, 3 more with ties; Jaws (it speeds up) and Beethoven's Fifth (a held note) fit no steady tempo, nor do most noises.
- The buzzer plays from C6 to B7, far above the staff. Written two octaves lower, every note stays within one ledger line. The usual "15ma" mark that says so was tried and left out by the owner: it took space and said nothing in the app.
- Of the libraries for notation in a browser, abcjs (MIT, about 150 KB gzipped, no fonts, works with the app's content security policy as it is) is the easiest to drive: the app writes a line of ABC text and the library lays it out. VexFlow draws the notation more exactly (a real 15ma clef, the buzz-roll mark) but takes about twice the work and a self-hosted font. OpenSheetMusicDisplay, Verovio and alphaTab are larger or blocked by the content security policy.
- At the size of a list row a staff is small; the owner wants it there anyway, compressed if need be.

## Options weighed

- **The library**: abcjs, VexFlow, or an own renderer.
- **Where**: everywhere in place of the waveform; only in the editor with the waveform in the lists; only for tunes.
- **Sounds that fit no steady tempo**: rounded to the nearest note values; drawn as noteheads without lengths; the waveform for those.
- **Where a tune gets a large staff**: the lists and the picker; everywhere a tune appears; only the tab of tunes.

## Decision

**Every sound is drawn as sheet music with abcjs, in place of the waveform**, in the editor, in the rows of the sounds page and in the picker. The library is loaded only on the sounds page.

**A sound that fits no steady tempo is rounded**: the app picks the tempo that fits best and rounds every length to the nearest note value, down to a 32nd. The drawing can then be slightly off; what the buzzer plays does not change.

**A tune gets a full-width staff** below its name in the tab of tunes and in the picker. Noises, and the rows of the events, keep one line with a small staff in place of the waveform.

How a sound is written:

- A beep followed by a pause of at least its own length is one note with a staccato dot; what is left of the pause is a rest. A beep without such a pause is a note held for its length.
- Notes are written two octaves lower than they sound, without a mark that says so.
- No bars and no time signature: the data has neither. Ties join lengths that no single note value covers.
- A slide is a note, a glissando line and a small note at the end; a trill is a note with tremolo slashes on its stem; a buzz is a note with a cross notehead.

## Consequences

- abcjs has no buzz-roll mark; a cross notehead stands in for it.
- The notation of a sound comes from its blocks in the web app; the API and the agent do not change.
- The sounds page loads about 150 KB more, once; the service worker keeps it for offline use.
