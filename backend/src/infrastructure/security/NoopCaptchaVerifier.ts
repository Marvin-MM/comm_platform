import type { CaptchaVerifier } from "../../domain/shared-kernel/ports/CaptchaVerifier";

/** Dev/test: captcha never required and always passes. */
export class NoopCaptchaVerifier implements CaptchaVerifier {
  readonly required = false;
  async verify(_token: string | null | undefined, _remoteIp?: string | null): Promise<boolean> {
    return true;
  }
}
