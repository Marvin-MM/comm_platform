# ADR 011 — Notifications and the activity indicator

## Context

§16 asks for a notification indicator in the global header and §19 asks the dashboard to
surface "what needs attention". Neither was possible: announcements are the only push-shaped
data the platform had, and they are organization- or challenge-scoped, carry no per-user read
state, and say nothing about a registration decision or a judging assignment.

The tempting shortcut is a client-side unread count derived from `myWork`. It would disagree
between tabs, reset on reload, and could not represent "seen" at all.

## Decision

Notifications are backend state, written by the **outbox worker** after the originating
transaction commits, and read through `myNotifications` / `unreadNotificationCount`.

- **Written post-commit, never in-request.** A notification cannot describe something that
  rolled back.
- **Idempotent on `(user_id, dedupe_key)`.** Outbox delivery is at-least-once, so the key is
  derived from the *event* and a redelivery lands on the unique index as a no-op.
- **Read state is one-way.** `read_at` is set once and a trigger refuses to clear it, so an
  unread badge cannot be resurrected to conceal that something was seen.
- **Links are relative-only**, enforced by a CHECK constraint. A notification is clicked from
  inside the product with the platform's credibility behind it; an absolute URL would be an
  open redirect.
- **Readable by exactly one person.** There is no organizer or support view — a notification
  stream is a user's activity graph.
- **Fan-out failures are swallowed and metered.** A notification is a convenience view of state
  that is already durable elsewhere; throwing would dead-letter the job and take the realtime
  hint and cache invalidation in the same payload down with it.

## Alternatives rejected

- **Client-derived counts** — disagree across tabs, cannot represent "seen".
- **Polling `myWork` for a badge** — fetches the whole dashboard aggregate to render a number.
- **Realtime-only delivery** — a notification missed while offline would never arrive.

## Security implications

RLS scopes every row to `current_user_id()`. Inserts require the system actor, so a request
cannot fabricate a notification for another user. The update policy repeats the ownership test
in `WITH CHECK` so a row cannot be reassigned on the way through.

## Accessibility implications

The unread count is in the trigger's accessible name, not only in a visual badge. Unread items
carry a visually-hidden "unread" annotation, so state is not conveyed by a dot alone.

## Testing

Idempotency under redelivery, independent fan-out to two users on one event, cross-user
isolation, one-way read state, and the unread count tracking the feed — all as `imp_app`
against the real database.
