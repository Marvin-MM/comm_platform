# Password Reset Abuse

## Triage

- Review rate-limit metrics by bounded keys, security events, and provider bounce/complaint signals.
- Do not disclose whether target emails are registered.

## Recovery

- Tighten configured per-IP, per-identifier, per-session, and global limits.
- Enable CAPTCHA where supported.
- Do not permanently lock accounts solely due to reset-request abuse.
