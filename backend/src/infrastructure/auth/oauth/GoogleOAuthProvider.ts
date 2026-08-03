import type {
  OAuthAuthorizationParams,
  OAuthProviderPort,
  OAuthUserProfile,
} from "../../../domain/identity/ports/OAuthProvider";

export interface GoogleOAuthConfig {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly redirectUri: string;
}

export class GoogleOAuthProvider implements OAuthProviderPort {
  readonly provider = "GOOGLE" as const;

  constructor(private readonly config: GoogleOAuthConfig) {}

  getAuthorizationUrl(params: OAuthAuthorizationParams): string {
    const q = new URLSearchParams({
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      response_type: "code",
      scope: "openid email profile",
      state: params.state,
      code_challenge: params.codeChallenge,
      code_challenge_method: params.codeChallengeMethod ?? "S256",
      access_type: "online",
      prompt: "select_account",
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${q.toString()}`;
  }

  async exchangeCode(code: string, codeVerifier: string): Promise<OAuthUserProfile> {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
        redirect_uri: this.config.redirectUri,
        grant_type: "authorization_code",
        code_verifier: codeVerifier,
      }),
    });
    if (!tokenRes.ok) {
      throw new Error(`Google token exchange failed: ${tokenRes.status}`);
    }
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      throw new Error("Google token response missing access_token");
    }

    const profileRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    if (!profileRes.ok) {
      throw new Error(`Google profile fetch failed: ${profileRes.status}`);
    }
    const profile = (await profileRes.json()) as {
      sub: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    return {
      provider: "GOOGLE",
      providerUserId: profile.sub,
      email: profile.email?.toLowerCase() ?? null,
      emailVerified: Boolean(profile.email_verified),
      displayName: profile.name ?? profile.email ?? "Google User",
      avatarUrl: profile.picture ?? null,
    };
  }
}
