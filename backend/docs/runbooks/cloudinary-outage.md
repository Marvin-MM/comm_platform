# Cloudinary Outage

## Triage

- Check signed upload creation, completion verification, resource fetch, and deletion failures separately.
- Confirm whether user submissions can proceed without required media.

## Recovery

- Do not trust browser-supplied metadata while Cloudinary API verification is unavailable.
- Leave upload intents in their current state; scheduled cleanup can retry deletion/finalization later.
- Communicate deadline extensions through audited deadline-change flow when participant impact exists.
