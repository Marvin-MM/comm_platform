import type {
  OAuthAuthorizationParams,
  OAuthProviderPort,
  OAuthUserProfile,
} from "../../../domain/identity/ports/OAuthProvider";

export interface GitHubOAuthConfig {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly redirectUri: string;
}

export class GitHubOAuthProvider implements OAuthProviderPort {
  readonly provider = "GITHUB" as const;

  constructor(private readonly config: GitHubOAuthConfig) {}

  getAuthorizationUrl(params: OAuthAuthorizationParams): string {
    const q = new URLSearchParams({
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      scope: "read:user user:email",
      state: params.state,
      code_challenge: params.codeChallenge,
      code_challenge_method: params.codeChallengeMethod ?? "S256",
    });
    return `https://github.com/login/oauth/authorize?${q.toString()}`;
  }

  async exchangeCode(code: string, codeVerifier: string): Promise<OAuthUserProfile> {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
        code,
        redirect_uri: this.config.redirectUri,
        code_verifier: codeVerifier,
      }),
    });
    if (!tokenRes.ok) {
      throw new Error(`GitHub token exchange failed: ${tokenRes.status}`);
    }
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      throw new Error("GitHub token response missing access_token");
    }

    const userRes = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "innovation-platform",
      },
    });
    if (!userRes.ok) {
      throw new Error(`GitHub user fetch failed: ${userRes.status}`);
    }
    const user = (await userRes.json()) as {
      id: number;
      login: string;
      name?: string | null;
      avatar_url?: string;
      email?: string | null;
    };

    let email = user.email?.toLowerCase() ?? null;
    let emailVerified = false;

    if (!email) {
      const emailsRes = await fetch("https://api.github.com/user/emails", {
        headers: {
          Authorization: `Bearer ${tokenJson.access_token}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "innovation-platform",
        },
      });
      if (emailsRes.ok) {
        const emails = (await emailsRes.json()) as Array<{
          email: string;
          primary: boolean;
          verified: boolean;
        }>;
        const primary =
          emails.find((e) => e.primary && e.verified) ??
          emails.find((e) => e.verified) ??
          emails[0];
        if (primary) {
          email = primary.email.toLowerCase();
          emailVerified = primary.verified;
        }
      }
    } else {
      emailVerified = true;
    }

    return {
      provider: "GITHUB",
      providerUserId: String(user.id),
      email,
      emailVerified,
      displayName: user.name ?? user.login,
      avatarUrl: user.avatar_url ?? null,
    };
  }
}
