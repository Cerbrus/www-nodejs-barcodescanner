# Barcode Scanner

Scan an empty package's barcode (handheld scanner on a Raspberry Pi, or phone camera) and the product lands on the app's own shopping list. Single user, home use.

## Read first

Before changing code, read:

- `docs/plan.md` — what is open, what was never tested, what is known but unexplained
- `docs/decisions/README.md` — the index of settled choices, one record each; open the records that touch the change. Don't reopen a decision without the user
- `docs/architecture.md` — modules, data model, scan rules, API, web app, settings
- `docs/deployment.md` — pull-based Docker deployment on the Pi, backup, notifications
- `docs/use-cases.md` — expected behaviour

`docs/archive/` holds finished plans, reports and reviews: a record of then, not of now. Read one only when the history of a choice matters. `docs/archive/done.md` lists everything finished, with date and time.

When a decision changes, follow the rules at the top of `docs/decisions/README.md` first: a new record with the next number that says what it supersedes or changes, the old record marked "superseded by" or "partly changed by", a row in the index. Then change the affected docs. When an item of `docs/plan.md` is done, move it to `docs/archive/done.md` with the date and time it was done (`2026-11-12 19:09`) and remove it from the plan. When behaviour changes, update the use case and `README.md` with it.

## In short

- One `app` container: NestJS serves `/api/v1/...` and the built Angular app. SQLite at `/data/app.db`.
- One `hardware-agent` container: Python `evdev`, reads the scanner, posts scans and its log lines to the API, plays the buzzer through the Pi's PWM.
- Product lookup through `ProductConnector` classes, all queried in parallel; results are suggestions, the user names each barcode once.
- Web push for unknown handheld scans. The service worker is TypeScript (`apps/product-front/src/sw/`), bundled to `/sw.js` by `tools/build-service-worker.mjs` through the Nx target `product-front:service-worker`, which build and serve run first; it shares its cache names and messages with the app through `app/offline-files.ts`. It keeps the web app's files so the app starts from the device, and never touches API calls.
- Google's Gemini, through `GeminiService` only (free tier, key in `GEMINI_API_KEY`), does two things. It proposes the product of an unknown barcode after the shop lookup, with the naming rules as fallback (`core/rules/naming-ai.ts`). And for the owner it imports a recipe from a link or pasted text: `core/rules/recipe-import.ts` checks the answer, and a product the app has not becomes a draft (`catalog_item.draft`) that lives only in recipes until the owner confirms or replaces it. Nothing the model answers is used unchecked, and a failure never saves half a recipe.
- Login with Google for an allowlist of accounts: one global guard, signed session cookie, a token for the hardware agent. Without `GOOGLE_CLIENT_ID` every request gets 503; login is off only with `LOGIN=off` on a development copy. New routes are for logged-in users by default; mark one `@Public()` only when it must work without login, `@Agent()` only when the hardware agent needs it, and `@OwnerOnly()` when it belongs to the system parts that only the owner account gets. A new route also goes in `src/test/route-table.ts`, with who may call it, or the route-access test fails.
- Feedback from inside the app is called a remark in the code (`RemarkService`, `/api/v1/remarks`, the `remark` table), because "feedback" already means the sounds at the scanner. Every account writes remarks; only the owner sends one to GitHub.
- No Bring, no PostgreSQL, no CQRS, no user table.
- Deployment: a pull request lands when the owner approves it, through the release train (`.github/workflows/release-train.yml`). GitHub Actions checks it and builds images to `ghcr.io`; systemd timers on the Pi pull them, take the deployment files from the tag of the version they run, and push an hourly database backup to a private repository.

## Layout

| Part             | Directory              | Notes                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API              | `apps/product-api/`    | NestJS, TypeORM, SQLite. Layers under `src/`: `api` (controllers, dto, guards, pipes), `core` (services, rules, connectors, logging), `data` (entities, migrations), `config`. Integration tests in `src/test/`. `.env.example` is the start of a local `.env`                                                                                                                                                |
| Web app          | `apps/product-front/`  | Angular 22, TailwindCSS. Pages in `src/app/pages/`, shared pieces in `components/`, state in `services/shopping.store.ts`, `services/recipe.store.ts` and `services/membership-card.store.ts`, texts in `src/assets/i18n/`, global styles in `src/styles/`, the service worker in `src/sw/`                                                                                                                   |
| Hardware agent   | `apps/hardware-agent/` | Python, evdev                                                                                                                                                                                                                                                                                                                                                                                                 |
| Shared library   | `libs/shared/`         | Plain TypeScript that the API and the web app both use, imported as `@barcodescanner/shared`: the shapes of what they exchange (`api.ts`), the event map (`events.ts`), the limits and code patterns, the product name and note cleaners and the name key, and the reader and writer of the recipe code. No Angular, NestJS, TypeORM or Node modules in it; lint enforces it                                  |
| Deployment       | `deployment/`          | Compose file, `env.template` (the start of the Pi's `.env`) and the scripts the Pi fetches from the tag of its version: `install.sh`, `update.sh`, `firewall.sh`, `backup.sh`. Their bats tests are in `deployment/test/`                                                                                                                                                                                     |
| CI and agents    | `.github/`             | Workflows (`build.yml` runs the checks and builds the images, `docs.yml` checks the docs, the release train, the issue investigator, the Dependabot reviewer, the registry cleanup), their scripts in `scripts/` with tests in `scripts/test/`, the agents' instructions (`issue-investigator.md`, `dependabot-helper.md`), the train's pictures in `release-train/`, and `zizmor.yml` for the workflow audit |
| Tools            | `tools/`               | `changelog.mjs` (the "What's new" file), `build-service-worker.mjs`, `specs-next-to-files.mjs` (a web app file needs a spec beside it), `check-node-version.mjs` (every Node version follows `.nvmrc`), `coverage-ratchet.mjs` (coverage may not drop below `coverage-baseline.json`)                                                                                                                         |
| End-to-end tests | `e2e/`                 | Playwright with the installed Chrome; starts the built app itself (`start-app.mjs`) with a stand-in for Gemini (`gemini-stand-in.mjs`) and makes its own camera picture (`barcode-video.mjs`). Every `*.e2e.ts` runs without being listed; the three camera specs run in their own projects, and `a11y.e2e.ts` runs last, with axe, against `a11y-baseline.json`                                              |
| Data             | `data/`                | `seed-items.json` and `icons/` are committed; everything else is ignored                                                                                                                                                                                                                                                                                                                                      |

Nx project names: `product-api`, `product-front`, `shared`. `.nvmrc` holds Node's major version (26) for CI, the Dependabot reviewer and `nvm`; `package.json` asks for 24 or newer. `knip.json` configures the check for unused files, exports and packages, `stylelint.config.mjs` the check of the web app's styles.

## Commands

```bash
yarn install
yarn product-api:serve      # port 3020
yarn product-api:build
yarn product-front:serve    # port 4200
yarn product-front:build
yarn lint:all                         # lint and type check of every project and of e2e, the format check, stylelint over the web app's SCSS, and the spec check of the web app
yarn format                           # Prettier over the code and every Markdown file
yarn product-api:test                 # rules, connectors, settings, session signing, the log buffer, Gemini against a stand-in
yarn product-api:test:integration     # services on a temporary SQLite file; login guard, every route's callers, push, the schema against the entities, the whole app over HTTP
yarn product-front:test               # the web app's logic, components and service worker, in Vitest without a browser
yarn shared:test                      # the shared library: the recipe code, product names, notes and barcode patterns
yarn test:all                         # the Nx test targets of every project
yarn e2e                              # builds both apps, starts them on port 3931 with an empty database and drives them in headless Chrome, axe included
yarn hardware-agent:test              # the agent with a fake scanner, buzzer and API, in seconds; needs Python 3 only
yarn changelog                        # writes the "What's new" file from the git tags
yarn check:all                        # what CI checks, see below
```

`yarn check:all` is what CI runs, one part per job: `check:lint` (lint:all, knip, madge, `yarn dedupe --check`, the Node version check), `check:api` (API and shared tests with coverage), `check:web` (web app tests with coverage), `check:e2e`, `check:agent` (agent tests with coverage), `check:scripts` (shellcheck, the release train's carry test, the bats tests), `check:audit` (the image's packages, failing on a high advisory that `npmAuditIgnoreAdvisories` in `.yarnrc.yml` does not list; see [0172](docs/decisions/0172-tar-advisories-ignored-until-node-gyp-takes-tar-8.md)) and `check:workflows` (zizmor and actionlint). Each coverage part fails when coverage drops below `coverage-baseline.json`; `yarn coverage:ratchet` raises the file after coverage went up, and never lowers it. Locally the full run needs `pipx` (coverage.py, zizmor), Docker (actionlint) and shellcheck; the `*:coverage` commands run one part's coverage.

Don't start the serve commands from a session; ask the user to run them. Keep `yarn check:all` green. A web app build over its budget (600 kB initial, 2 kB per component style) fails `yarn product-front:build` itself. Spec files are found by their names, nothing has to be registered: API unit specs are any `*.spec.ts` under `apps/product-api/src/` outside `src/test/`, integration specs `apps/product-api/src/test/*.integration.spec.ts`, shared specs `libs/shared/src/**/*.spec.ts`, e2e specs `e2e/*.e2e.ts`. Web app tests sit next to the file they test as `*.spec.ts`; shared stand-ins for the store and the event stream are in `src/testing/fakes.ts`. A change to the web app comes with its test: `tools/specs-next-to-files.mjs` fails on a component, page, service, directive, pipe or store without a spec beside it, unless its list names the spec that covers it.

A local API without Google settings needs `ENVIRONMENT=development` and `LOGIN=off` in `apps/product-api/.env`; copy `apps/product-api/.env.example`.

## Code style

- Prettier: single quotes, 120 characters, 4-space indent, LF, no trailing commas, Angular parser for HTML. `yarn format` fixes it; `yarn lint:all` checks it, Markdown included.
- ESLint: strict TypeScript (`no-any`, `explicit-member-accessibility`), ordered imports, blank lines between multi-line class members, max 75 lines per function. Every rule is an error; lint passes without warnings.
- Angular: prefix `app`, standalone components, signals over observables in components, `@ngx-translate` with EN and NL. Every visible text goes in both language files. Templates and styles live in their own `.html` and `.scss` files next to the component, never inline; only a component declared inside a spec file may be. No `style` attributes in templates (`[style.x]` bindings are allowed); the accessibility rules of angular-eslint are on. Lint enforces all of it.
- Icons: `<app-icon name="..." />`, with `[label]` for an icon that carries meaning on its own; never the icon font's class. A new icon goes in `app/icon-names.ts` and in the font request in `styles.css`.
- Shared pieces: use the components that exist before writing markup again: `app-confirm` for a delete question, `app-sheet` with its required `heading` and `app-sheet-actions` for a popup's buttons, `app-search-field`, `app-back-link`, `app-disclosure`, `app-segments`, `app-item-icon`, `app-icon-choice`. Dates use `DATE_FORMATS` from `app/date-formats.ts`, shop names `app/connectors.ts`, name search `matchesName` and `hasExactName` from `app/name-search.ts`.
- Styling: own style files are SCSS, and every value comes from a token of `docs/design-system.md`: sizes `--text-*`, weights `--font-weight-*`, corners `--radius-*`, icon sizes `--icon-*`, colours the variables below; templates use the same scales through Tailwind (`text-sm`, `rounded-md`). stylelint checks it in `yarn lint:all`; the themes are skipped. Every SCSS file nests related selectors with `&` (`.style { &-a {} &.mod {} }`), never flat siblings. `src/styles.css` is only the Tailwind entry with the font request, `@theme`, the colour tokens and the print rules; shared classes go in a partial of `src/styles/` (loaded by `src/styles/index.scss` inside `@layer components`), or in a shared component when the markup repeats too. Colours come from the CSS variables of `styles.css`, written with `light-dark()` when light and dark differ; `--danger-text` is the text on `--danger`, `--toast` and `--toast-text` colour the toasts. No hard-coded colours in components, and no fixed border width, corner radius or card shadow: use `--border-width`, `--border-style`, `--radius-*`, `--shadow` and `--shadow-float`. A component's styles stay under 2 kB.
- Themes: a new theme needs its own `src/styles/themes/_<name>.scss`, in the form `@scope ([data-skin='<name>']) to ([data-skin]) { :scope[data-skin='<name>'] { ... } }` and loaded in `src/styles/index.scss`, its name in a group of `app/skins.ts` and in both language files, and its start colours in `index.html`. Toast and danger text need a contrast of 4.5:1 or more in light and dark; `theme.service.spec.ts` checks it.
- NestJS: controller calls service, service uses TypeORM directly. No use-case classes, mappers or repository interfaces. Schema changes need a new migration; `synchronize` is off. The entities declare the migrations' indexes and foreign key names, and a test fails when they differ; write each `CONSTRAINT ... FOREIGN KEY ... REFERENCES ...` clause of a migration on one line.
- API layers: one class per file for controllers, request types, entities, services and logging; lint enforces it. Imports point inward only (`api` to `core` to `data`), `api` does not import TypeORM; lint enforces it. Module files only wire things together. A request type declares every field it takes: the API refuses any other with 400.
- Shared library: a type, limit or rule that the API and the web app both need is written once in `libs/shared` and imported from `@barcodescanner/shared` where it is used; no copy in an app and no file that only passes it on. Templates take limits through `[attr.maxlength]`. Product names are saved through `cleanProductName` and compared by `productNameKey`.
- Settings: read them through `AppConfig`; `process` is forbidden elsewhere. A new setting goes in the settings table of `docs/architecture.md`.
- A table has one owning service; other services ask it. Work that writes several tables runs through `TransactionRunner`, and events go out after it; `.transaction()` is called nowhere else.
- No explanatory comments.

## Hard rules

- No secrets in the repo. `.env` files and everything in `data/` except the seed file and icons are git-ignored; `apps/product-api/.env.example` holds no secret.
- `data/icons/` holds the user's own icon set and `data/seed-items.json` the seed data. Both are committed and ship in the image.
- The repo and images are public. Runtime settings go in the `.env` file on the Pi, keys in its `data/` folder, never in code, docs or an image. No LAN addresses or personal addresses in the docs.
- The database backup repository is private and separate; nothing from it belongs here.
- Bring's web app is a functional reference for the list page, nothing more.
- The app must work without the icon folder.
- Supermarket APIs are unofficial: a connector failure must never fail a scan. The same goes for a failed push notification.
- Docs live in `docs/`.
