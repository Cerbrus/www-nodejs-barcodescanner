# Barcode Scanner

Scan the barcode of an empty package before tossing it, and the product lands on the household shopping list. A handheld scanner is connected to a Raspberry Pi; a phone can scan with its camera through the web page. One user, one list, home use.

## What it does

- **Scan to list**: a known barcode puts its product on the list, or counts the quantity up. A second read within 1 second is ignored. A code that is no product barcode, such as a QR code with a web address, is refused at the scanner with the error sound.
- **Name once**: an unknown barcode waits in an inbox. Albert Heijn and Open Food Facts are asked what it is, Google's Gemini proposes the product from what they say (rules do when there is no key or no answer), the user picks or creates the product once, and every later scan is automatic. Names are compared without regard to case, spaces or accents: "creme" finds Crème fraîche, and a second "melk" beside Melk cannot be made. The product search moves with the arrow keys, and Enter picks. A cart toggle in the prompt names new packages without putting them on the list. A product's page can also look barcodes up by name at Open Food Facts and link the ones that are ticked, without a package to scan.
- **Collect while shopping**: a toggle on the phone's scan page. While it is on, a scan moves the product from the list to recent instead of adding it, and an unknown barcode is named from the products on the list. The products still to buy show below the camera, and a tap checks one off. The handheld scanner keeps adding.
- **Recipe import**: the owner pastes a link to a recipe, or its text, and gets a recipe: Google's Gemini, on its free tier, turns the ingredient lines into the app's products with quantities and notes. The app reads the page of a link itself when the site allows it, and Gemini reads it when not. A product the app does not have becomes a draft that the owner confirms or replaces by an existing product. Needs a key in `GEMINI_API_KEY`; without it the app is the same minus this button, and the rules propose the product of an unknown barcode.
- **Recipes**: keep a recipe as a list of products with quantities and notes and a description, and put it on the list in one go, or tick only what is not in the house. A product can be marked as always in the house, such as olive oil or salt; a recipe then leaves it unticked. One undo takes it back. Every recipe has a category such as dinner, soup or baking; the Recipes page groups them by it and can show one category alone. A recipe has a picture: an import keeps the one of its page, and you can choose or take one yourself and pick the cut; the Recipes page shows the recipes as tiles with it. Each recipe has a QR code that holds the whole recipe: scan it with the handheld scanner and everything is on the list, or with the phone camera and tick what to buy; chosen codes print on A4, twelve to a page, with cut marks at the edge.
- **Shopping list**: tiles grouped by shop section, with icon, quantity and note. Tap to check off, tap a recent item to put it back, search to add by hand, remove what should not come back.
- **Membership cards**: each account keeps its own shop cards, as a barcode or QR code typed in, read with the camera or read from a screenshot; the kind of code follows from the code. A card shows over the whole page in the colour and with the logo of its shop, the code large and the number below it, for the till to scan, with its details in markdown behind a fold; it also shows without a connection. A star makes a card a favourite, shown first and larger. Forty-five Dutch chains are known, from Albert Heijn, Jumbo, Lidl and Action to drugstores, building supplies, pet shops, clothing and fuel stations, each with a colour looked up at the shop itself; any other card goes under its own name.
- **Phone**: pull a page down to reload it, camera scanning, installable on the home screen, thirty-one themes that each come in light and dark, with the season's theme by itself if wanted, Dutch and English, push notification, naming the proposed product, when the handheld scanner reads something unknown.
- **Sound**: a buzzer at the scanner plays the result of each scan and a random tune when it starts; which sound for which result is chosen in the app, where sounds are built from notes, shown as sheet music and can be played on the phone too, also with the mute switch on, the note that sounds lit up on the staff.
- **Feedback**: report a bug, a wish or a note from inside the app, about the part you point at, also the bottom menu (right click, or tap the active tab while pointing); the text may use markdown, shown rendered on the Feedback page; the owner can send one on to GitHub as an issue, where an agent can investigate it. A remark on GitHub shows how far the issue has come (picked up, questions, ready for review with its pull request, merged, released in which version, live). A number on the System tab shows the owner how many remarks are still open. Marking a remark as handled asks for a confirmation; in this and every other confirmation (reject, remove, delete, log out) the confirm button has focus, so Enter confirms and Escape or Cancel backs out. Handled remarks sit behind a "handled" item; a remark's actions sit at its top right, under a ⋮ menu when there is more than one. Ctrl+Enter sends. A remark's text and kind can be edited until it is on GitHub, and rejected, which hides it; a remark changed after the owner's preview is not sent until he has seen the new text.
- **What's new**: a changelog page for every account, with the date and time and a summary per version, expanding into its notes; `yarn changelog` rebuilds it from the git tags.
- **Oversight**: scan history with undo, a live system log, a page per product with its barcodes, and the design system with every theme side by side.
- **Runs itself**: the Pi pulls new versions by itself, with the deployment files of the version it runs, and pushes an hourly database backup to a private repository.
- **Accessible**: every dialog and search field has a name, icons stay silent for screen readers, and the browser test checks every page and theme with axe.

## How it is built

| Part                | Directory              | Stack                                                                                 |
| ------------------- | ---------------------- | ------------------------------------------------------------------------------------- |
| API                 | `apps/product-api/`    | NestJS, TypeORM, SQLite; layered into `api`, `core`, `data`, `config`                 |
| Web app             | `apps/product-front/`  | Angular 22, TailwindCSS                                                               |
| Hardware agent      | `apps/hardware-agent/` | Python, evdev                                                                         |
| Deployment          | `deployment/`          | Docker Compose, systemd timers, shell scripts                                         |
| CI and tools        | `.github/`, `tools/`   | GitHub Actions workflows and their scripts, Node scripts for the build and its checks |
| Seed data and icons | `data/`                | `seed-items.json`, `icons/*.png`                                                      |

On the Pi two containers run: `app` (API plus the built web app, SQLite file on a volume) and `hardware-agent` (reads the scanner, posts scans to the API). A reverse proxy in front provides HTTPS. Login is with Google, for the accounts on an allowlist; without the Google settings the app refuses every request.

## Documentation

| Document                                     | Content                                                                                              |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| [docs/use-cases.md](docs/use-cases.md)       | What the product does, from the user's point of view                                                 |
| [docs/architecture.md](docs/architecture.md) | Modules, data model, scan rules, API, web app                                                        |
| [docs/deployment.md](docs/deployment.md)     | Raspberry Pi setup, automatic updates, reverse proxy, backup and restore, notifications              |
| [docs/decisions/](docs/decisions/README.md)  | One record per feature and technology choice, with the reasoning; start at the index                 |
| [docs/plan.md](docs/plan.md)                 | What is open, what was never tested; what is done is in [docs/archive/done.md](docs/archive/done.md) |

## Development

Needs Node.js 24 or newer and Yarn 4. The images and the build run Node 26, the version in `.nvmrc`. Yarn installs no package younger than a day and runs install scripts only for the packages listed in `dependenciesMeta` of `package.json`.

First copy `apps/product-api/.env.example` to `apps/product-api/.env`: it sets `ENVIRONMENT=development`, so the API lets the web app on port 4200 call it, and `LOGIN=off`, without which a copy without Google settings answers every request with 503.

```bash
yarn install
yarn product-api:serve                # API on port 3020
yarn product-front:serve              # web app on port 4200, talks to the API on 3020
yarn lint:all                         # lint and type check, formatting (Markdown included), stylelint on the styles, a spec beside every web app file
yarn product-api:test                 # rules, connectors, settings and session signing
yarn product-api:test:integration     # services against a temporary SQLite file; login guard, every route's callers, push and the whole app over HTTP
yarn product-front:test               # the web app's logic, components and service worker, without a browser
yarn shared:test                      # the shared library: the recipe code, product names, notes and barcode patterns
yarn e2e                              # the built app in headless Chrome: scan, name, check off, offline, camera, upright barcode, recipe code, draft products, accessibility
yarn hardware-agent:test              # the hardware agent with a fake scanner, buzzer and API
yarn check:all                        # everything CI checks, coverage, audits and the shell script tests included
```

A new spec file runs without being listed anywhere. CI runs `yarn check:all` as parallel jobs; test coverage may not drop below `coverage-baseline.json`.

The API keeps its data in a SQLite file, `data/app.db` by default (`DATABASE_PATH` overrides it). It is created and seeded from `data/seed-items.json` on first start and is not committed. `GET /api/v1/health` reports the status and the running version (`dev` locally; builds of `master` get a version such as `1.0.20`, see docs/deployment.md).

The camera and notifications need HTTPS, so they work through the reverse proxy and on `localhost`, not on a plain LAN address.

## Deployment in short

A push to `master` checks the code, builds two `linux/arm64` images on GitHub Actions, starts each once, and publishes them to `ghcr.io`. A timer on the Pi checks every minute whether the registry has new images and pulls them when so, with the compose file and scripts of that version. First install on a Pi, which takes the other files from the latest release:

```bash
curl -fsSLO https://raw.githubusercontent.com/Cerbrus/www-nodejs-barcodescanner/master/deployment/install.sh
sudo bash install.sh
```

Details, settings and the restore procedure are in [docs/deployment.md](docs/deployment.md).

## Data

`data/seed-items.json` holds the shop sections, the products with icon and emoji, and a starting list. `data/icons/` holds one icon per product, named after the product's `icon` value. Both ship inside the image. Nothing secret is in this repository or in the images: settings live in `.env` on the Pi, the database and keys in its `data/` folder.
