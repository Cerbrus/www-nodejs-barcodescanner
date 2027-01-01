# Deployment

How the product runs on the Raspberry Pi. Everything here is in place on the server Pi; what was never tested on a fresh one is listed in [plan.md](plan.md).

## Principle

The Pi pulls; nothing pushes to the Pi.

1. A push to `master` makes GitHub Actions check the code, build the `app` and `hardware-agent` images, start each once, and publish them to GitHub's container registry (`ghcr.io`), tagged `latest`, with the version number and with the commit hash.
2. A systemd timer on the Pi runs every minute: fetch the compose file and scripts of the version it runs, ask the registry for the digest of each image, ask Compose what a restart would change, and stop there when the images on the Pi are the registry's, Compose would leave every container as it is and the compose file is unchanged. Otherwise pull the images and restart what changed.
3. The Pi needs Docker and outbound internet, plus `git` and `sqlite3` for the backup. No inbound port for deployment, no SSH key in GitHub, no Node or Python on the Pi.

The repository and the images are public, so the Pi needs no GitHub token and no registry login. Set each image package to public once on GitHub after the first build; new packages start private even in a public repository. Secrets never go into an image.

## The server Pi

Checked over SSH on 2026-11-12:

| Fact           | Value                                                                                                                        |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Model          | Raspberry Pi 3 Model B+                                                                                                      |
| OS             | Debian 13 (trixie), 64-bit (`aarch64`)                                                                                       |
| Memory         | about 900 MB, plus the same amount of swap; roughly 600 MB available                                                         |
| Disk           | 10 GB free                                                                                                                   |
| Docker         | Engine 29.9.3 and compose plugin v5.7.1, installed 2026-11-12 from Docker's Debian repository                                |
| Other services | `recipes`, `webserver` and `fan-control`                                                                                     |
| Port 3020      | free                                                                                                                         |
| Network        | wired and wifi interface; point the proxy at the wired address                                                               |
| Scanner dongle | `/dev/input/by-id/usb-0581_011c-event-kbd`                                                                                   |
| Memory limits  | available since 2026-11-12: `cgroup_enable=memory cgroup_memory=1` added to `/boot/firmware/cmdline.txt` (backup next to it) |

Consequences:

- Build `linux/arm64` images only.
- The install script must install Docker Engine and the compose plugin on a fresh Pi; on this one they are present.
- Memory is tight, so nothing is built on the Pi.
- Every container in the compose file gets a memory limit, so the app cannot starve the other services. A fresh Pi needs the kernel parameters above before limits work; the install script adds them and asks for a reboot.

## On the Pi

```
/opt/barcodescanner/
|-- docker-compose.yml    # fetched by the updater, from the tag of the version it runs
|-- update.sh             # the updater; refreshes itself and the two scripts below
|-- firewall.sh           # limits the app's port to the reverse proxy
|-- backup.sh             # database backup to the private repository
|-- backup_key(.pub)      # SSH key that only reaches the backup repository
|-- backup/               # working copy of the backup repository
|-- .env                  # local settings and secrets, never overwritten, readable by root only
`-- data/                 # owned by user 1000
    |-- app.db            # SQLite database
    |-- recipe-pictures/  # the picture of each recipe, in two sizes
    |-- push-keys.json    # key pair for notifications
    |-- session-secret    # signs the login cookies
    |-- session-ends.json # per account, when it last logged out
    `-- logs/app.log      # log file with its rotated files
```

Systemd units: `barcodescanner-update.timer` (every minute), `barcodescanner-backup.timer` (hourly), `barcodescanner-firewall.service` (at boot).

One-time install on a fresh Pi:

```bash
curl -fsSLO https://raw.githubusercontent.com/Cerbrus/www-nodejs-barcodescanner/master/deployment/install.sh
sudo bash install.sh
```

The script itself comes from `master`; it takes the other files from the latest release. `deployment/install.sh` can be run again safely. It:

1. installs Docker Engine and the compose plugin, `git` and `sqlite3` if they are missing;
2. adds the kernel parameters for container memory limits if they are missing (needs one reboot);
3. creates `/opt/barcodescanner/` with `data/`, the three scripts and an `.env` from `deployment/env.template` of the latest release, filling in the scanner device when one is plugged in and creating `AGENT_TOKEN`;
4. adds the PWM overlay for the buzzer to `/boot/firmware/config.txt` if it is missing (it works after a restart of the Pi);
5. creates the backup key and prints its public half;
6. installs and starts `barcodescanner-update.timer` (2 minutes after boot, then every minute), `barcodescanner-backup.timer` (hourly) and `barcodescanner-firewall.service`;
7. runs the updater once.

After the first install, fill in `.env` (next sections): `ALLOWED_SOURCE`, `BACKUP_REPO`, `PUSH_SUBJECT`, and the login settings: without `GOOGLE_CLIENT_ID` the app answers every request with 503.

The updater, `deployment/update.sh`, reads the version of the app image on the Pi (`APP_VERSION`) and fetches `docker-compose.yml`, its own `update.sh`, `firewall.sh` and `backup.sh` from the git tag `v<version>` of that version ([0152](decisions/0152-pi-takes-the-deployment-files-of-its-version.md)). So the files on the Pi are always those of the images it runs, which passed the checks together; a push to `master` reaches the Pi only once its images are published. It fetches them to a temporary folder and copies one to the disk only when it changed, so a run that finds nothing new writes nothing to the SD card. A script that does not parse (`bash -n`) is not installed. An image without a published version, such as a local build, or a tag that does not exist yet, keeps the files the Pi has. Then it decides whether there is anything to do, with two checks. The first compares the registry's digest of each image with the image on the Pi, which finds a new release. The second is a dry run of `docker compose up -d`, which names every container Compose would create, recreate or start: that finds a changed `IMAGE_TAG` or other setting in `.env`, a container that stopped, and images that were pulled but never started. Compose compares the content of the image a container was made from, so an image that was only rebuilt with the same content restarts nothing. When both checks find nothing and the compose file is unchanged, the run ends there, after `firewall.sh` has checked that its rule is still in place. Otherwise it pulls the images, fetches the files again from the tag of the version it pulled, runs `docker compose up -d --remove-orphans`, prunes old images and reapplies the firewall rule. `docker compose up -d` only restarts containers whose image or configuration changed. If GitHub is unreachable it keeps the files it has.

## Compose file

`deployment/docker-compose.yml` is the source. In short:

- `app`: port `${APP_PORT:-3020}`, volume `./data:/data`, runs as user 1000, memory limit 256 MB. The image carries its own health check on `/api/v1/health`.
- `app`: reads the whole `.env`.
- `hardware-agent`: `/dev/input` mounted read-only, device rule `c 13:* rmw`, the folder of the Pi's PWM for the buzzer (`BUZZER_PWM_FOLDER`, writable, at `/pwmchip`), memory limit 64 MB, not privileged. It gets only its own settings, not the whole `.env` ([0154](decisions/0154-the-agent-gets-only-its-own-settings.md)): `SCANNER_DEVICE`, `AGENT_TOKEN`, `API_BASE`, `FEEDBACK_OUTPUT`, `PWM_CHANNEL` and `LOG_LEVEL` from `.env`, and `PWM_CHIP=/pwmchip`. It still runs as root; an ordinary user waits for a try on the Pi (see [plan.md](plan.md)).

## Images

Built by `.github/workflows/build.yml` on a GitHub-hosted ARM runner, so no emulation:

- `ghcr.io/cerbrus/barcodescanner-app`: root `Dockerfile`. Builds API and frontend, then installs only the API's runtime packages, with Yarn from the lockfile the API build writes (`dist/apps/product/yarn.lock`), and rebuilds `better-sqlite3` for the image. What ships is the tree the image audit checks. The version, commit hash and build time are baked in as `APP_VERSION`, `APP_COMMIT` and `APP_BUILT` and shown by the health endpoint and the System page.
- `ghcr.io/cerbrus/barcodescanner-agent`: `apps/hardware-agent/Dockerfile`.

Both start from base images pinned by digest (`node:26-slim@sha256:...`, `debian:trixie-slim@sha256:...`); Dependabot proposes the new digests.

A push that only changes documentation or the Dependabot set-up starts no build: nothing in the images would differ. Such a push runs `.github/workflows/docs.yml` instead, which checks the formatting of every Markdown file, the links between the docs (lychee, offline), and that nothing links the old decisions page.

The checks are `yarn check:all` ([0149](decisions/0149-ci-runs-check-all-in-parallel-jobs.md)), run as parallel jobs: lint (lint, type check, formatting, the spec check, knip, madge, the lockfile and the Node version), api, web, e2e (whose production build fails over its budget), agent and scripts (shellcheck, the release train's carry test and the bats tests of the deployment scripts), audit (`yarn npm audit` of the packages the app image installs, failing on a high or critical advisory, with the full list of every package as a summary) and workflow audit (zizmor and actionlint). The test jobs fail when coverage drops below `coverage-baseline.json` ([0150](decisions/0150-coverage-only-goes-up.md)). The lint job also fails on an address of the house network in any file outside `docs/archive/`; the prefix it looks for is the repository secret `LAN_PREFIX`, so it is not in the repository itself. One job named `checks` passes only when all of them did. A failed e2e keeps Playwright's results as a run artifact for 7 days. Every job has a timeout.

The images are built beside the checks. Each is started in its job: the app image, started with `LOGIN=off`, must answer `/api/v1/health` within 60 seconds and the agent image must load `evdev` ([0151](decisions/0151-images-are-started-before-they-get-tags.md)). A build that publishes pushes them as `unchecked-<commit>`; they get their real tags only when the checks pass, both at once. Pushes to `master` wait in one queue and publish a version tag and a commit-hash tag; `latest` moves only when the commit is still the head of `master`, otherwise the newer build moves it. Pull requests build and start both images without pushing, and a new push to a pull request cancels the build of its previous commit. The release train gives its images the commit-hash tag alone; the push to `master` that follows finds them, skips the checks and the build, and gives them the version tag and `latest`. An image under a commit-hash tag therefore always passed the checks.

Old images leave the registry every Monday at 04:17 UTC ([0133](decisions/0133-old-images-leave-the-registry.md)): `.github/workflows/registry-cleanup.yml` runs `.github/scripts/registry-cleanup.sh` for both packages. `latest`, the ten newest versions and everything changed in the last 24 hours stay, with every image those point at; the rest goes, tagged or not. Started by hand it only lists what would go, unless "Only list what would be removed" is switched off; the same form takes the number of versions that stay and other tags to keep. When a manifest cannot be read (a registry error, a token problem), the job removes nothing from that package and fails.

### Version numbers

Every build of `master` gets a version `major.minor.patch`, for example `1.0.20`, worked out by `.github/scripts/version.sh`:

- `major.minor` comes from `version` in the root `package.json` and is raised by hand when a change deserves it.
- `patch` is the number of commits since `major.minor` last changed, so it rises with every push without anyone doing anything, and the same commit always gets the same number. The commit that raises `major.minor` is patch 0: `1.0.56`, then `1.1.0`, `1.1.1`, and so on.
- A new minor or major release is therefore one edit: change `version` in `package.json` to `1.1.0` or `2.0.0` and push. The third number in that file is not used.
- After the images are published, the workflow puts the git tag `v<version>` on the commit, so a version on the System page leads back to its code, and creates a GitHub release for it. The release text lists the commit subjects since the previous version; the Releases page of the repository is the change log. The app shows the same list on its "What's new" page, from `assets/changelog.json`, which the image build writes from the tags plus the version it is building; the file is not kept in git.

Where to find the version of a build: on the System page, in the health endpoint, and in GitHub Actions. A run's title there is the commit message, which GitHub fixes before the version is known; the version is in the image job names ("app image 1.0.15") and in the summary at the top of the run page. The tags page of the repository lists every version with its commit.

A local run without the build arguments reports version `dev`.

### Dependency updates

Dependabot (`.github/dependabot.yml`) opens pull requests every Monday. Packages that must move together come as one pull request per family: Angular, Nx, NestJS, and the linting tools. Minor and patch updates of everything else come as one pull request. Major versions of npm packages are left out, except for a security fix; `yarn upgrade-interactive` or `npx npm-check-updates` shows them, and they are done by hand. Further one for the Docker base images, their digests included, and one for the GitHub Actions, major versions included. Security updates come apart from that schedule, as one pull request per ecosystem (npm, Docker, Actions) that holds every open security fix. Actions of others than `actions/*` and `Cerbrus/*` are pinned to a commit with the version as a comment, and zizmor checks that and the other security settings of the workflows ([0147](decisions/0147-workflows-hold-only-the-rights-they-need.md)). Yarn installs no package younger than a day and runs install scripts only for the packages in `dependenciesMeta` of `package.json` ([0148](decisions/0148-yarn-keeps-its-supply-chain-defaults.md)); a new package that needs its build gets an entry there, and an urgent security update younger than a day goes into `npmPreapprovedPackages` in `.yarnrc.yml`. A pull request runs the checks and builds both images without publishing. Nothing reaches the Pi until the pull request is merged into `master`.

**Reviewer.** Green checks do not say whether an update changes what the product does. `.github/workflows/dependabot-helper.yml` runs every morning and calls the shared reviewer of [Cerbrus/workflows](https://github.com/Cerbrus/workflows) at its tag `v1`, which other repositories of the owner use as well ([0121](decisions/0121-shared-dependabot-reviewer.md)); a change there reaches this repository when that tag moves. Its first job costs nothing: it lists the Dependabot pull requests that are at least 24 hours old, have finished their checks and were not reviewed yet for their current commit. For each of those it starts a Claude agent, which reads what changed between the versions, finds where this repository uses it, judges the effect on the product's behaviour, runs the checks, repairs what is small and clear, and leaves one comment with a verdict: safe to merge, merge with care, or do not merge. It never merges. Its instructions are in the shared workflow; what it has to know about this product (its parts, the checks to run, what is off limits) is in `.github/dependabot-helper.md`.

Limits on what it can use: at most 3 pull requests per run, at most 3 reviews per pull request, 60 steps and 30 minutes per review, and the smaller Claude model. The numbers are in the shared workflow. To review right away, start the workflow by hand with the age set to 0 or with one pull request number. It uses the repository secret `CLAUDE_CODE_OAUTH_TOKEN`, a subscription token made with `claude setup-token` that is valid for a year, so runs count against the owner's Claude plan. The Claude GitHub App must be installed on the repository. GitHub pauses scheduled workflows of a public repository after 60 days without activity; the Actions page shows a button to switch them on again.

### Issue investigator

An issue that the owner's account labels `investigate`, whoever wrote it, starts `.github/workflows/issue-investigator.yml`: an agent treats what the issue asks as the owner's decision and implements it in a pull request that is ready for review, with tests and docs, whose title starts with the issue (`[Issue #77] ...`); it asks only when a real question is open, and gives a plan when a design is needed first. It answers in one comment, and the workflow labels the issue with the verdict from that comment (`agent: implemented`, `agent: needs answers`, `agent: too large`, `agent: not possible`, `agent: not a bug`). A report of a bug is verified first, and rejected as not a bug only when the agent proved that it does not hold; to overrule that, answer in a comment and set the label again. The comment also carries its estimate of complexity and severity, which the workflow sets as two labels on the issue as well (`complexity: small`, `medium` or `large`; `severity: low`, `medium` or `high`); these six labels and the verdict labels must exist in the repository. When the comment has no verdict the workflow knows, the run fails and the issue is handed to the owner. The workflow copies the estimate and `bug` or `enhancement` to the agent's pull request, see "Labels on a pull request". Its instructions are in `.github/issue-investigator.md`. It uses the same subscription token as the Dependabot reviewer, so each run counts against the owner's Claude plan. A run is split into jobs with their own time limits: investigate 120 minutes, checks 30, repair 90, recheck 30, finish 10 and hand-over 5; the agent takes at most 200 steps each time it is called, once per time the label is set. The agent reads only the comments of the owner and its own, which the workflow collects in a file, and only the jobs without the agent may start workflows or remove runs. What needs the owner is assigned to him: an issue with questions, a plan or a failed run, or the pull request to review. To continue after questions: answer in a comment and set the label again. The same workflow waits for the build checks of its pull request; when they fail, the agent gets one more run to repair them, and when they still fail the owner is told on the pull request and the issue gets `agent: checks failed`. To let the agent repair a pull request once more: Actions, "Issue investigator", "Run workflow" with the issue number; the task `rebase` there puts the pull request on top of `master` first, which the release train asks for by itself after a conflict. To have the agent change its pull request: write the remarks on the pull request, at lines of the change or in the conversation, and submit a review with "Request changes". The agent gets what the owner wrote since its last revision, changes the same branch and answers in one comment; the pull request then needs a new approval. A plain comment starts nothing. The task `revise` under "Run workflow" does the same by hand, and is the way for a pull request that was opened before 2026-11-20 and is not on top of `master`. The owner, as code owner of every file, is asked to review. It opens its pull request ready for review, and the workflow starts the checks of that pull request itself when none appear. His approval of that pull request lands it, see "Release train". The repository also has issue forms for a bug report and a feature request under `.github/ISSUE_TEMPLATE/`, with the same headings the app uses.

### Release train

A pull request lands through the owner's approval, not through a merge by hand. `.github/workflows/release-train.yml` collects every pull request he approved at its current commit, rebases them onto `master` one after another, runs the build's checks on the result and moves `master` to it; that push publishes the images the train built as one version for all of them. How it works is in [architecture.md](architecture.md), why in the records of [decisions/](decisions/README.md) from [0059](decisions/0059-release-train.md) on.

- **Start**: an approval starts it, and it leaves within 5 minutes, sooner when no pull request that can board is left without approval; your own pull requests and the ones it leaves out do not count. A train with nobody approved does not wait. To leave at once or to take only some pull requests: Actions, "🚂 Release train", "Run workflow" on `master`, with the numbers separated by spaces. Those still need the approval.
- **Left out**, each with a comment on the pull request: one that conflicts (the agent rebases its own, and it rides the next train on the same approval when the rebase changed nothing beyond the conflict; otherwise it gets a comment and needs a new approval, as any other pull request does after a rebase), one whose own checks fail (it rides once they pass), one from a fork and one that changes a workflow file (land those by hand).
- **When it stops**: nothing is merged, every pull request on the train gets a comment with the run, and the approvals stay. Start it again from the Actions page or by the next approval.
- **Token**: the secret `RELEASE_TRAIN_TOKEN` in the environment `release`, which is limited to `master`. It is a fine-grained token of the owner's account for this repository only, with read and write on contents and pull requests and nothing else. When it expires the train stops at its last step; make a new one with the same rights and replace the secret.

### Labels on a pull request

Every pull request gets its labels by itself, from `.github/scripts/pull-request-labels.sh`: `area: ...` for the parts it touches, `migration`, `no deploy` (landing it publishes no version) and `lands by hand` (a workflow file or a fork: the train refuses it, merge it by rebase yourself), and for a pull request that closes an issue that issue's `bug` or `enhancement`, `complexity: ...` and `severity: ...`. The release train adds `train: on board`, `train: left behind` or `train: derailed`, so `label:"train: left behind"` lists what is stuck. A label set by hand that is not one of these stays. The labels are set again at every push, when the body changes and each time the train looks at the pull request; a label of these kinds that you remove by hand comes back.

GitHub blocks the trigger `pull_request_target` on public repositories by default, and a blocked workflow ends in a startup failure. An Actions policy of this repository (Settings, Actions, Policies: "Labels workflow may use pull_request_target") allows it for `pull-request-labels.yml` only. That workflow runs the script from `master` and never the pull request's code; another workflow with this trigger needs its own policy.

## Settings (`.env`)

`install.sh` copies `deployment/env.template` to `.env` once; updates never overwrite it. The app reads the whole file; the hardware agent gets only its own settings, through the compose file.

The least that must be set: `SCANNER_DEVICE`, and for login `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `PUBLIC_URL`, `ALLOWED_EMAILS` and `AGENT_TOKEN`; at start the server log names the ones that are empty. Without `GOOGLE_CLIENT_ID` the app answers every request with 503. Everything else is optional or has a default.

| Variable                                   | Meaning                                                                                                                                                                                                                                                                                    |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `IMAGE_TAG`                                | `latest` by default. Set a version number such as `1.0.20` to pin that version.                                                                                                                                                                                                            |
| `APP_PORT`                                 | Host port of the web app and API, default `3020`                                                                                                                                                                                                                                           |
| `ALLOWED_SOURCE`                           | Address of the reverse proxy; only it may reach `APP_PORT`. Several addresses: comma-separated. Empty means open to the whole network.                                                                                                                                                     |
| `SCANNER_DEVICE`                           | Path under `/dev/input/by-id/` of the scanner, ending in `-event-kbd`                                                                                                                                                                                                                      |
| `BACKUP_REPO`                              | SSH address of the private backup repository. Empty switches the backup off.                                                                                                                                                                                                               |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | The Google OAuth client for login. An empty id makes the app refuse every request (503); login can be off only on a development copy (`LOGIN=off`, see [architecture.md](architecture.md#login)).                                                                                          |
| `PUBLIC_URL`                               | Address the site is reached at, such as `https://shopping.example.com`, without a slash at the end                                                                                                                                                                                         |
| `ALLOWED_EMAILS`                           | Google accounts that may log in, comma-separated                                                                                                                                                                                                                                           |
| `OWNER_EMAIL`                              | The account that also gets the system parts (log, history, scanner status, sounds, test notification). Empty: the first address of `ALLOWED_EMAILS`                                                                                                                                        |
| `GITHUB_ISSUES_TOKEN`                      | Lets the owner send feedback from the app to GitHub as an issue. A fine-grained personal access token for the one repository, with read and write on issues only. Empty: the button is not shown                                                                                           |
| `GITHUB_REPOSITORY`                        | The repository the issues go to, as `owner/name`. Default: this project's                                                                                                                                                                                                                  |
| `GEMINI_API_KEY`                           | Lets the owner import a recipe from a link or pasted text, and has Gemini propose the product of an unknown barcode. An API key of Google's Gemini, made in Google AI Studio on the free tier, without a billing account. Empty: the button is not shown and the rules propose the product |
| `AGENT_TOKEN`                              | Secret the hardware agent uses instead of a login; `install.sh` creates it                                                                                                                                                                                                                 |
| `CSP_MODE`                                 | Content security policy: `enforce` (default) blocks what the policy does not allow, `report` only writes to the system log what it would block, `off` sends no policy. Restart the app after changing it                                                                                   |
| `FEEDBACK_OUTPUT`                          | `none` (default) or `buzzer`: sound at the scanner, see "Buzzer" below                                                                                                                                                                                                                     |
| `BUZZER_PWM_FOLDER`                        | The folder of the Pi's PWM that the agent's container gets for the buzzer; empty (default) means no sound. See "Buzzer" below                                                                                                                                                              |
| `PUSH_SUBJECT`                             | Contact address sent to the push services with every notification: `mailto:you@your-domain` or an `https` address. Set your own; some push services refuse placeholder addresses.                                                                                                          |

Find the scanner path with `ls -l /dev/input/by-id/` after plugging in the dongle. Optional and not in the template: `GEMINI_MODEL` (default `gemini-3.5-flash-lite`) picks the model that reads a recipe and names a barcode, `CONNECTORS` (default `ah,off`) picks the product lookup sources, `LOG_LEVEL` (default `INFO`) sets how much the hardware agent logs, and `PWM_CHANNEL` (default `0`) the channel of the buzzer's PWM. Every setting the app and the agent read, with its default and who sets it, is in the settings table of [architecture.md](architecture.md#settings).

## Reverse proxy (Nginx Proxy Manager)

Add a proxy host:

- **Domain name**: `shopping.<your domain>`.
- **Forward to**: scheme `http`, the wired LAN address of the server Pi, port `3020`. Nginx Proxy Manager runs as an add-on in Home Assistant on another machine, so give the server Pi a fixed address.
- **Firewall on the server Pi**: set `ALLOWED_SOURCE` in `.env` to the proxy's address. `deployment/firewall.sh` then drops every other source for the app's port; it runs at boot (`barcodescanner-firewall.service`) and with every run of the updater, each minute, so a rule that got lost comes back by itself. Without this anything on the LAN can reach the port directly, around the proxy. Requests made on the Pi itself, such as `curl http://127.0.0.1:3020/api/v1/health`, keep working. It builds the new rules in the chain `BARCODESCANNER-NEW` and swaps them in whole, so a bad entry in `ALLOWED_SOURCE` keeps the rules that were in place ([0153](decisions/0153-firewall-swaps-its-rules-and-fails-closed.md)). With no rules in place yet, the chain `BARCODESCANNER-CLOSED` lets only the Pi itself and its containers in until the entry is fixed. A failure goes to the app's system log as `firewall: ...`, once per failing setting (`/run/barcodescanner-firewall.failed`).
- **Options**: Block Common Exploits on.
- **SSL**: request a certificate, Force SSL on, HSTS on, HSTS Subdomains off.
- **Access List**: "Blocked", as on every public host (see "What the proxy does for every host"). A host that only the administrator uses gets "LAN only". Never expose port 3020 directly either way.
- **Advanced**, for the live event stream:

```nginx
location /api/v1/events {
    proxy_pass http://<pi-address>:3020;
    proxy_buffering off;
    proxy_read_timeout 1h;
}
```

### What the proxy does for every host

The reverse proxy applies the same rules to every public host; they and their reasons are in the `Cerbrus/HomeAssistant` repository. Two of them touch this app:

- The proxy can block an address after repeated refused logins on hosts with their own password login. This app signs in with Google only and is not on that list: its API answers every `POST` without a valid session with 401, so a phone whose session ended would block the address it is on.
- The proxy counts every answer in the 4xx range from outside as a probe. This app answers 401 to a client that is not logged in, so keep such answers out of the normal flow.

## Reaching the site from inside the home network

When the site's public name points at the router, some routers pass requests from inside the network back in badly: small files load, large ones hang, and the page stays blank. Seen here on a laptop while a phone worked. The fix is a local DNS record on the home network's DNS server (Pi-hole: Settings, Local DNS Records) that points the site's name straight at the reverse proxy's LAN address. Devices at home then skip the router; from outside nothing changes. Give every name on the same proxy its own record.

## Updates, rollback, backup

- **Update**: push to `master`, or approve a pull request and let the release train push; the Pi follows within about a minute once the images are published. The barcode scanner and the card scanner share the Pi and each have an updater every minute, which only pulls when the registry has a new image (changed from every 5 minutes on 2026-11-16, as in the card scanner); both take the lock `/run/lock/docker-update.lock` around pulling, restarting and pruning, so one never prunes while the other pulls. Without it, Docker's image store broke the other's pull with "lease does not exist" (seen 2026-11-15). An updater that waits more than ten minutes for the lock skips that round.
- **Check**: the System page or `curl http://127.0.0.1:3020/api/v1/health` for the running version, `systemctl list-timers barcodescanner-update.timer`, `journalctl -u barcodescanner-update`, `docker compose ps`.
- **Rollback**: set `IMAGE_TAG=<version>` in `.env`, for example `1.0.20`; the updater follows within a minute, or run it by hand. The same goes for the way back to `latest` and for any other change to `.env`. Only the ten newest versions are kept in the registry; to stay on an older one for longer, start the registry cleanup by hand with that tag to keep before the next Monday, and it is still gone at the scheduled run after that. Database migrations only go forward, so restore the database backup when rolling back past a migration. Tested 2026-11-15: from 1.1.87 to 1.1.77 and back, each updater run about 30 seconds, both containers on the pinned tag, health answering with the pinned version. Tested again 2026-11-16 17:54, after the updater of 1.1.102 turned out to skip rollbacks and was repaired in 1.1.106: from 1.1.106 to 1.1.102 and back, both ways picked up by the timer without a run by hand, each within 80 seconds of the change to `.env`.
- **Backup**: see the next section. The log files are not backed up.
- **Branch rules**: the repository has a ruleset `protect-master` on the default branch: no pushing to it, no deleting it and no force-push, with one exception, the repository's admin role, which is the owner's account. A workflow token cannot push to `master`, also not one with write access to the contents: the build only pushes tags, and the Dependabot reviewer and the issue agent only push to their own branches. The release train is the one workflow that moves `master`, and it does so with a token of the owner's account, so as the admin role. The exception covers all three rules, so the owner's account can also rewrite history on `master`; nothing has to be switched off for that, and nothing stops it either.
- **Logs**: the System page shows the live log; the same lines are in `/opt/barcodescanner/data/logs/app.log` (JSON lines, rotated at 256 KB, three old files kept).

## Database backup

The database is the state that cannot be rebuilt: the links between barcodes and products, your own products, the list and the scan history. `deployment/backup.sh` writes it as SQL text and pushes it to a private git repository, so a dead SD card costs at most an hour of changes. The pictures of the recipes (`data/recipe-pictures/`) go along as files in a folder `recipe-pictures` beside the dump: a picture of your own cannot be rebuilt either, and one from a site only as long as the site keeps it.

How it works:

- `barcodescanner-backup.timer` runs `backup.sh` every hour, and once after boot when a run was missed.
- The script first compares the database file's modification time with its last run and stops when nothing was written since. Otherwise it reads the database read-only with `sqlite3 .dump` while the app keeps running, writes `backup/app.sql`, copies the recipe pictures over the ones in the backup, and commits and pushes only when the content changed. A changed picture also writes to the database, so it is never missed. A failed push is retried on the next run.
- The repository's history is the retention: every change is a commit, and `git log -p app.sql` shows what changed.
- It pushes with its own SSH key, `/opt/barcodescanner/backup_key`, which is a deploy key of the backup repository only. Nothing else on the Pi and no other repository can be reached with it.
- The backup repository must be private. This repository and the images stay free of data and keys.

One-time setup:

1. Create an empty private repository, for example `barcodescanner-backup`.
2. `install.sh` creates the key and prints the public half. Add it to the backup repository under Settings, Deploy keys, with write access. With the GitHub CLI: `gh repo deploy-key add backup_key.pub --repo <account>/barcodescanner-backup --allow-write --title "server pi"`.
3. Set `BACKUP_REPO=git@github.com:<account>/barcodescanner-backup.git` in `/opt/barcodescanner/.env`.
4. Run it once: `sudo systemctl start barcodescanner-backup.service`, then `journalctl -u barcodescanner-backup -n 20`.

The script writes its result to the app's system log: "backup: pushed" with the commit after a push, and an error line when the dump or the push fails. A run that finds nothing changed stays silent.

Check: the system log, `systemctl list-timers barcodescanner-backup.timer` and the commit list of the backup repository.

Restore, on a new or repaired Pi after `install.sh`:

```bash
cd /opt/barcodescanner
sudo docker compose stop app
git clone git@github.com:<account>/barcodescanner-backup.git /tmp/restore
sudo rm -f data/app.db data/app.db-wal data/app.db-shm
sudo sqlite3 data/app.db < /tmp/restore/app.sql
sudo rm -rf data/recipe-pictures
sudo cp -r /tmp/restore/recipe-pictures data/ 2>/dev/null || true
sudo chown -R 1000:1000 data/app.db data/recipe-pictures 2>/dev/null || sudo chown 1000:1000 data/app.db
sudo docker compose up -d
```

The backup holds the database and the recipe pictures, nothing else. A recipe whose picture files are missing shows as one without a picture. On a new card also fill in `.env` again: scanner device, proxy address, backup repository, the Google client id and secret, `PUBLIC_URL`, `ALLOWED_EMAILS`, the buzzer settings. The app makes new keys in `data/`, so everyone logs in once more and each device turns notifications off and on again.

Clone with your own GitHub login, or add the new Pi's `backup_key.pub` as deploy key first and remove the old one. For an older state, check out an earlier commit of the backup repository before loading `app.sql`. The dump includes the migration table, so a newer app version migrates it forward at start.

## Login with Google

The app has its own login. Set it up once:

1. In the Google Cloud console create a project and, under APIs and Services, an OAuth client of type "Web application". Authorised redirect address: `<PUBLIC_URL>/api/v1/auth/google/callback`. Authorised JavaScript origin: `<PUBLIC_URL>`.
2. On the consent screen (Google Auth Platform, Audience) set the user type to "External" and the publishing status to "Testing", and add the Google accounts that will log in as test users. With user type "Internal", which is offered when the project sits under an organisation, a normal Google account is refused with `Error 403: org_internal`. In testing mode the first login shows "Google hasn't verified this app"; continue past it.
3. Put the client id and secret in `.env` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, and set `PUBLIC_URL` and `ALLOWED_EMAILS`. Check that `AGENT_TOKEN` has a value.
4. Restart both containers: `sudo docker compose up -d --force-recreate`.
5. Open the site: it shows the login page. After logging in, set the proxy host's access list back to "Blocked", otherwise there are two logins.

Check: `curl -i http://127.0.0.1:3020/api/v1/list` on the Pi answers `401`; the system log says "login is on for 1 Google account(s)"; a handheld scan still arrives, which proves the agent token works.

Notes:

- The client secret, the agent token and the session secret (`data/session-secret`) exist only on the Pi. `.env` is readable by root only.
- Logging out on one device ends that account's sessions on all its devices; the time is kept in `data/session-ends.json`, which the backup does not hold. Logging everyone out: delete `data/session-secret` and restart the app.
- Locked out, for example after a typo in `ALLOWED_EMAILS`: fix `.env` over SSH and restart. Emptying `GOOGLE_CLIENT_ID` does not switch login off: the app then refuses every request (503).
- The firewall rule stays: only the reverse proxy reaches the app's port.

## Buzzer

Optional sound at the scanner: a passive buzzer, the kind with two legs of the same length and an open underside. Held between 3.3 V and ground it gives a single click; one that gives a steady tone is an active buzzer and does not work here ([0135](decisions/0135-passive-buzzer-on-pwm-with-pitch.md)).

The buzzer draws more than a pin of the Pi may give, so it sits behind a transistor. With an NPN transistor (BC337, BC547 or 2N2222), a resistor of 1 kΩ, one of 100 Ω and a diode (1N4148), connected with the Pi switched off:

- 5 V (physical pin 2 or 4) through the 100 Ω resistor to one leg of the buzzer, the plus leg when it is marked.
- The other leg of the buzzer to the collector of the transistor.
- The diode across the two legs of the buzzer, its stripe on the 5 V side.
- GPIO 18, which is physical pin 12, through the 1 kΩ resistor to the base.
- The emitter to ground, physical pin 14 next to it.

The legs of a transistor differ per type: look them up for the one in hand. The pin has to be GPIO 18; GPIO 14 is taken by the fan.

The tone is made by the Pi's PWM, not by the agent's code. `install.sh` adds the line `dtoverlay=pwm,pin=18,func=2` to `/boot/firmware/config.txt`; it works after a restart of the Pi. After that restart:

```bash
readlink -f /sys/class/pwm/pwmchip0
```

Put what that prints in `.env` as `BUZZER_PWM_FOLDER`, set `FEEDBACK_OUTPUT=buzzer`, restart with `sudo docker compose up -d`, and play every signal once:

```bash
cd /opt/barcodescanner
sudo docker compose exec hardware-agent python3 agent.py --test-feedback
```

Set `BUZZER_PWM_FOLDER` only once that folder exists: Docker does not start the agent's container when the folder is missing. With the setting empty the agent runs without sound and says so in the log.

The sounds page has a button per sound as well, and the choice of sound per scan result. The signals are listed in [architecture.md](architecture.md). The analogue sound output of a Pi 3 uses the same PWM; do not play sound through it on this Pi.

## Notifications

Nothing to install: the app creates its key pair in `/opt/barcodescanner/data/push-keys.json` on first use and each device subscribes from the System page. The Pi needs outgoing internet access only.

- Set `PUSH_SUBJECT` in `.env` and restart the app (`sudo docker compose up -d`).
- The proxy must serve `/sw.js` like any other file; no extra configuration.
- Check: the test button on the System page, and the system log, which records every send and the push service's answer when one fails.
- The key file is not in the backup. After a restore on a new card the app makes a new pair, and each device turns notifications off and on again once.

## Icon set

The icon files (`data/icons/`, English file names such as `milk.png`) and the seed file (`data/seed-items.json`) are committed. The image build copies both to `/app/data/`, so they update with every deploy and nothing is copied to the Pi by hand. The `icon` of each seed item is one of the file names without extension.
