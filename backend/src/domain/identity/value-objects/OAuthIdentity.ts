export type OAuthProvider = "GOOGLE" | "GITHUB";

export class OAuthIdentity {
  constructor(
    readonly provider: OAuthProvider,
    readonly providerUserId: string,
    readonly email: string | null,
  ) {}
}
