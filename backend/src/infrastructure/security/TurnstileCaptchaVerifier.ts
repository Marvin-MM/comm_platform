import type { CaptchaVerifier } from "../../domain/shared-kernel/ports/CaptchaVerifier";
import type { Logger } from "../../shared/logging/logger";

/**
 * Cloudflare Turnstile siteverify.
 * See https://developers.cloudflare.com/turnstile/get-started/server-side-validation/
 */
export class TurnstileCaptchaVerifier implements CaptchaVerifier {
  readonly required = true;

  constructor(
    private readonly secret: string,
    private readonly logger: Logger,
  ) {}

  async verify(token: string | null | undefined, remoteIp?: string | null): Promise<boolean> {
    if (!token || token.trim().length === 0) return false;
    try {
      const body = new URLSearchParams();
      body.set("secret", this.secret);
      body.set("response", token);
      if (remoteIp) body.set("remoteip", remoteIp);

      const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body,
      });
      if (!res.ok) {
        this.logger.warn({ status: res.status }, "Turnstile siteverify HTTP error");
        return false;
      }
      const json = (await res.json()) as { success?: boolean };
      return json.success === true;
    } catch (err) {
      this.logger.error({ err }, "Turnstile siteverify failed");
      return false;
    }
  }
}
