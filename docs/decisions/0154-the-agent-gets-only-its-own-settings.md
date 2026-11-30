# 0154. The hardware agent gets only its own settings

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (findings `SEC-13` and `PKG-14`)

## Context

Both containers read the whole `.env`, so the hardware agent, which reads a USB device and writes to the PWM, also held the Google client secret, the GitHub token and the Gemini key. It runs as root.

## Options weighed

- Keep `env_file` for both containers.
- Hand the agent only the settings it reads, and run it as an ordinary user.

## Decision

- The agent's container no longer has `env_file`. The compose file hands it `SCANNER_DEVICE`, `AGENT_TOKEN`, `API_BASE`, `FEEDBACK_OUTPUT`, `PWM_CHANNEL` and `LOG_LEVEL` from `.env`, and `PWM_CHIP=/pwmchip`. The app keeps reading the whole file.
- Both images are built from base images pinned by digest.
- Running the agent as an ordinary user is accepted but not done: it needs the group ids of `input` and of the PWM files on the Pi, and a check that the Pi makes the new PWM files writable for that group in time. It waits for a try on the Pi ([0135](0135-passive-buzzer-on-pwm-with-pitch.md) asks that buzzer access from a container be proven there first); until then the agent runs as root.

## Consequences

A new setting of the agent must be added to its `environment` in `deployment/docker-compose.yml` as well as to `.env`.
