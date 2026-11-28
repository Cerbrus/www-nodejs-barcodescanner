# 0138. The scanner plays a random tune when it starts

- Status: accepted
- Date: 2026-11-28
- Decided by: the owner

## Context

With notes ([0135](0135-passive-buzzer-on-pwm-with-pitch.md)) and sounds of up to 10 seconds ([0137](0137-sounds-up-to-ten-seconds.md)) the buzzer can play tunes. The owner asked for nine well-known tunes beside "Shave and a haircut", "to play them randomly on startup". Only "New version live" played at a start, and only for a version higher than the last one announced ([0019](0019-announce-only-higher-version.md)).

## Options weighed

- **What a start is**: every start of the hardware agent; only a new version; or every start, with "New version live" dropped.
- **Which sounds the pick chooses from**: sounds the owner marks as tune; a fixed list of the built-in tunes; every sound.

## Decision

**A new event, "Scanner started", plays when the hardware agent starts**: at a start of the Pi, a restart of its container, and a deploy that restarts it. The agent plays it once per start, after its first contact with the app. "New version live" stays as it is and plays as well when a new version starts.

**"Random tune" is a choice for every event**, beside "no sound", and the default of "Scanner started". The agent picks one of the sounds marked as tune each time the event plays. With no sound marked, the event is silent.

**A sound can be marked as tune**, with a toggle in its editor; the list of sounds shows the mark. Thirty built-in sounds start marked: "Shave and a haircut" and 29 added with this decision, all checked by ear on the scanner's buzzer. In the public domain: Charge!, the Westminster chimes, a sad trombone, SOS and R in Morse, Für Elise, Ode to Joy, Happy Birthday, Tárrega's Gran Vals, Beethoven's Fifth, Chopin's Funeral March, In the Hall of the Mountain King, Korobeiniki, the William Tell galop, Eine kleine Nachtmusik, the Can-can, The Entertainer, the Turkish March, the Wilhelmus, Lang zal ze leven, Jingle Bells, Reveille and Taps. Each is an opening line or phrase.

**Six are under copyright**: the Imperial March, Close Encounters, Jaws, Mission: Impossible, the Pink Panther and Indiana Jones. It was pointed out that the repository is public; the owner added them anyway, as excerpts of a few seconds for a buzzer, which he considers fair use.

## Consequences

- A sound marked as tune does not count as in use by an event set to random, so it can be deleted or unmarked; the event then picks from the rest.
- The pick happens in the agent, so the API sends the steps of every tune with an event set to random.
- Tunes with notes far below C7 sounded unclear on this buzzer, so every tune is played in the key that puts its lowest note at B6, or as close as its range allows.
- Melodies written from memory can be wrong: three were, and were rewritten from published notation.
- The owner went through the tunes by ear on 2026-11-29. Close Encounters was dropped: it did not come across on the buzzer, so 29 built-in tunes remain, five of them under copyright. Reveille was rewritten from a MIDI score of the US call and plays its whole first section; Taps plays all 24 notes, staccato; Mission: Impossible plays its figure twice and ends on the home note, because the melody above it lies higher than this buzzer goes; the Pink Panther got its closing bar; the long notes of Indiana Jones are shorter; Jaws ends on a plain note and the sad trombone on a slow trill instead of a buzz. A migration changes each tune the owner did not edit.
