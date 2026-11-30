# 0157. The owner's events reach only the owner's stream

- Status: accepted
- Date: 2026-11-30
- Decided by: the owner, in the audit of 2026-11-29 (finding `ARCH-2`)
- Changes: in [0094](0094-server-sent-events.md), that every open page gets every event; the rest of that record stands

## Context

The system log is for the owner ([0045](0045-owner-and-other-accounts.md)), and the server refused other accounts the route that reads it. The event stream still sent every new log line to every open page, the email address of a refused login included, and so did the events of the scanner and its sounds.

## Options weighed

- Leave the stream as it is; the web app shows those events only to the owner.
- Filter on the server, by the account of the stream.

## Decision

`EventsService.stream` leaves out the `log`, `agent`, `feedback` and `feedback_settings` events for an account that is not the owner. The owner's stream and the hardware agent's stream get them as before. A refused login's address stays in the log, which only the owner reads.

## Consequences

The server, not the page, decides which account sees the owner's parts, for the live stream too.
