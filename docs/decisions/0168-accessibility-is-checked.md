# 0168. Accessibility is checked by lint and in the browser test

- Status: accepted, partly changed by [0173](0173-every-theme-passes-the-contrast-check.md)
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (findings `FRONT-10`, `FRONT-11`, `FRONT-13` and `FRONT-14`)

## Context

Nothing checked the app for accessibility. Turned on, the lint preset found real problems, white text on the light `--danger` of about fifteen dark themes was unreadable, toasts ignored the theme, and nothing looked at the rendered pages.

## Options weighed

- Fix what the audit found and check nothing further.
- Fix it, turn the checks on, and keep a list of what is known that may only shrink.

## Decision

- The angular-eslint accessibility preset is on for every template. The product search is a combobox that the arrow keys move through and Enter picks from.
- `--danger-text` is the text on `--danger`, and `--toast` and `--toast-text` colour the toasts. `theme.service.spec.ts` fails when toast or danger text has a contrast under 4.5:1 in any theme, light or dark.
- `e2e/a11y.e2e.ts` runs axe after the other browser tests: WCAG 2 A and AA on the main pages and the open naming sheet, and colour contrast on the list in every theme, light and dark. `e2e/a11y-baseline.json` lists what is known, by place and rule. The run fails on a violation that is not listed and on a listed one that is gone, so the list only shrinks. `A11Y_BASELINE=write` writes it again.

## Consequences

Every entry of the baseline today is a colour contrast, mostly `--text-muted` in the standard and most other themes; those wait for a theme pass.
