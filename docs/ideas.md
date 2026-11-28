# Ideas

Ideas from the owner, written down on 2026-11-20 to send through the feedback button as a test of that path. Nothing here is decided or built. Two other ideas were built: that an approval merges and merges release, the same day as the release train ([0059](decisions/0059-release-train.md)), and the split of the decisions into records ([index](decisions/README.md)). Each idea has the text to paste as a remark (kind: wish; the first line becomes the issue title, at most 80 characters; the whole text at most 2000) and what was found in the code on that date.

When an idea is built or dropped, move its outcome to [decisions/](decisions/README.md) and [plan.md](plan.md) and remove it here.

## 2. Template and styling out of the component file

### Remark

```
Give every component its own template and style file

Many components carry their template and styling inside the .ts file. Move each to a file next to it: name.component.html and name.component.scss (name.page.html and name.page.scss for pages), with templateUrl and styleUrl, the way the scan page does it.

- All components and pages, the small ones too. No style file when there is no styling.
- No change in what the app shows or does; the tests stay green without being weakened.
- Add the lint rule that forbids inline templates and styles (@angular-eslint/component-max-inline-declarations with template 0 and styles 0), so it stays this way.
- Move the text as it is; do not reformat it beyond what Prettier asks for an .html file.
```

### Found

- 21 components and pages have an inline `template` or `styles`; 8 already use `templateUrl`, among them the scan page and the list page.
- `angular-eslint` 22 is installed and has the rule `component-max-inline-declarations`. It is not switched on.
- The web app's tests already run components with `templateUrl` (`scan.page.spec.ts`), so the test setup needs no change.
- Prettier uses the Angular parser for `.html` and `yarn lint:all` checks it, so a moved template is formatted by those rules from then on.
- `CLAUDE.md` should get a line for it under "Code style".

### For the test

A plain refactoring over about 40 files. The expected verdict is "implemented", with the `CLAUDE.md` line left to the owner.

## 3. The shopping list under the camera while scanning

Told on 2026-11-28, as an idea for later. Not looked into yet.

When scanning in the shop to tick off products, the list stays in view: the camera picture shrinks as far as it needs to, and the shopping list fills the space below it, so the owner sees what is still to get while scanning.

## 4. Highlight the note that plays

Told on 2026-11-28, as an idea for later, once sounds were shown as sheet music ([0139](decisions/0139-sounds-shown-as-sheet-music.md)).

While a sound plays on the device ("this device" on the sounds page), the note that sounds lights up on its staff.

### Found

- abcjs gives every drawn note a class with its place in the line (`abcjs-n0`, `abcjs-n1`, …), in the order of the ABC text, so a note can be found and coloured with a class of its own.
- `SoundPlayerService` schedules every block on the Web Audio clock, so it knows when each block starts and ends; a `requestAnimationFrame` loop that reads `AudioContext.currentTime` can follow along.
- The work is the mapping from blocks to drawn notes: `sound-notation.ts` merges a beep and its pause into one note, splits a long length into tied notes (several symbols for one block), and draws a slide as two notes. It would have to return, per block, which drawn notes belong to it.
- Only on the device. For the scanner the app cannot know when the buzzer starts: the sound goes through the API and the agent with an unknown delay.
- About a medium change: the mapping in the converter with its tests, a signal of the playing block in the player, and the staff that sets and clears the class.
