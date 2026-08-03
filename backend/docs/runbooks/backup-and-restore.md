# Backup and Restore

## Backup

- Back up PostgreSQL with migration history and role/grant definitions.
- Back up durable Redis queue state only when operational policy requires it.
- Store secrets outside database backups.

## Restore

- Restore into an isolated environment first.
- Apply migrations forward, verify RLS is enabled/forced, and run runtime-role isolation tests.
- Validate outbox/queue consistency before exposing restored services.
