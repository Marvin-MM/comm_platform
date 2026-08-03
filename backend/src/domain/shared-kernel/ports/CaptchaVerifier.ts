/**
 * Optional bot protection for unauthenticated mutations (register/login/code request).
 * When CAPTCHA is not configured, the noop implementation always passes (dev/test).
 */
export interface CaptchaVerifier {
  /**
   * @param token Client captcha response token (may be null when captcha disabled)
   * @param remoteIp Optional client IP for providers that support it
   */
  verify(token: string | null | undefined, remoteIp?: string | null): Promise<boolean>;
  /** True when production captcha enforcement is active */
  readonly required: boolean;
}
