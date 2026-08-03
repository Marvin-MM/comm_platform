import type { OAuthProvider as OAuthProviderName } from "../value-objects/OAuthIdentity";

export interface OAuthUserProfile {
  readonly provider: OAuthProviderName;
  readonly providerUserId: string;
  readonly email: string | null;
  readonly emailVerified: boolean;
  readonly displayName: string;
  readonly avatarUrl: string | null;
}

export interface OAuthAuthorizationParams {
  readonly state: string;
  /** S256 code challenge for PKCE */
  readonly codeChallenge: string;
  readonly codeChallengeMethod?: "S256";
}

export interface OAuthProviderPort {
  readonly provider: OAuthProviderName;
  getAuthorizationUrl(params: OAuthAuthorizationParams): string;
  exchangeCode(code: string, codeVerifier: string): Promise<OAuthUserProfile>;
}
