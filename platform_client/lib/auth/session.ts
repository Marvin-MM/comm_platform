import {
  assertData,
  authenticatedServerGraphql,
} from "@/lib/backend/server-executor";
import { env } from "@/lib/env";
import { cookies } from "next/headers";
import type { OrgRole } from "./scopes";

const ME_QUERY = /* GraphQL */ `
  query Me {
    me {
      id
      email
      displayName
      bio
      skills
      avatarUrl
      linkedInUrl
      githubUrl
      twitterUrl
      emailVerified
      isSuperadmin
      # Drives the settings surface and the account-level banners: a pending email change and
      # an open deletion grace window are both things the user has to be able to act on from
      # anywhere in the product, so they travel with the session rather than being fetched
      # again on one page.
      pendingEmailHint
      accountDeletion {
        pending
        requestedAt
        scheduledFor
      }
      createdAt
    }
    myMemberships {
      id
      orgId
      userId
      role
      status
      version
      joinedAt
      leftAt
      # Batched server-side. The app shell previously issued one organization(id:) query per
      # membership on every authenticated page load — an N+1 on the hottest path that grew
      # with how many organizations a person belonged to.
      organizationName
      organizationSlug
      createdAt
    }
  }
`;

export type SessionUser = {
  id: string;
  email: string | null;
  displayName: string;
  bio: string | null;
  skills: string[];
  avatarUrl: string | null;
  linkedInUrl: string | null;
  githubUrl: string | null;
  twitterUrl: string | null;
  emailVerified: boolean;
  isSuperadmin: boolean;
  /** Masked address awaiting confirmation (§10.8), or null when no change is in flight. */
  pendingEmailHint: string | null;
  /** Open deletion grace window (§20.3), or null when none. */
  accountDeletion: {
    pending: boolean;
    requestedAt: string | null;
    scheduledFor: string | null;
  } | null;
  createdAt: string;
};

export type SessionMembership = {
  id: string;
  orgId: string;
  userId: string;
  role: OrgRole;
  status: string;
  version: number;
  organizationName: string;
  organizationSlug: string;
  joinedAt: string | null;
  leftAt: string | null;
  createdAt: string;
};

export type Session = {
  user: SessionUser;
  memberships: SessionMembership[];
};

export async function hasSessionCookie(): Promise<boolean> {
  const jar = await cookies();
  return Boolean(jar.get(env.SESSION_COOKIE_NAME)?.value);
}

export async function getSession(): Promise<Session | null> {
  if (!(await hasSessionCookie())) return null;

  const res = await authenticatedServerGraphql<{
    me: SessionUser | null;
    myMemberships: SessionMembership[];
  }>(ME_QUERY);

  if (res.errors?.some((e) => e.extensions?.code === "UNAUTHORIZED")) {
    return null;
  }

  try {
    const data = assertData(res, "getSession");
    if (!data.me) return null;
    return {
      user: data.me,
      memberships: (data.myMemberships ?? []).filter(
        (membership) => membership.status === "ACTIVE",
      ),
    };
  } catch {
    return null;
  }
}

export function membershipForOrg(
  session: Session | null,
  orgId: string,
): SessionMembership | null {
  if (!session) return null;
  return session.memberships.find((m) => m.orgId === orgId) ?? null;
}
