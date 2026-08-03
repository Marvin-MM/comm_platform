export const identityTypeDefs = /* GraphQL */ `
  type User {
    id: ID!
    email: String
    displayName: String!
    bio: String
    skills: [String!]!
    avatarUrl: String
    linkedInUrl: String
    githubUrl: String
    twitterUrl: String
    emailVerified: Boolean!
    isSuperadmin: Boolean!
    """Masked pending address while an email change awaits confirmation (§10.8)."""
    pendingEmailHint: String
    """Deletion grace window, when one is open (§20.3)."""
    accountDeletion: AccountDeletionStatus
    createdAt: DateTime!
  }

  type PublicUser {
    id: ID!
    displayName: String!
    bio: String
    skills: [String!]!
    avatarUrl: String
    githubUrl: String
  }

  type AuthPayload {
    user: User!
  }

  type OrgMembership {
    id: ID!
    orgId: ID!
    userId: ID!
    role: OrgRole!
    status: String!
    version: Int!
    joinedAt: DateTime
    leftAt: DateTime
    active: Boolean! @deprecated(reason: "Use status")
    """
    Name and slug of the organization this membership is in.

    Present so a client can label an organization switcher from \`myMemberships\` alone. Without
    it the app shell issued one \`organization(id:)\` query per membership on every
    authenticated page load — an N+1 that grew with how many organizations a person belonged
    to, on the hottest path in the product.
    """
    organizationName: String!
    organizationSlug: String!
    createdAt: DateTime!
  }

  enum OrgRole {
    OWNER
    ADMIN
    STAFF
    COMMUNITY_MEMBER
  }

  """
  One live session belonging to the caller. \`reference\` is a one-way digest of the opaque
  session token, never the token itself: it identifies a session for revocation but cannot
  be replayed as a credential.
  """
  type UserSession {
    reference: ID!
    current: Boolean!
    createdAt: DateTime!
    lastSeenAt: DateTime!
    expiresAt: DateTime!
    """Coarse client label derived from the user agent. Never the raw header."""
    clientLabel: String!
    """Stable pseudonym for the source network, for recognising unfamiliar sign-ins."""
    networkLabel: String!
  }

  type LinkedOAuthProvider {
    provider: OAuthProvider!
    linkedAt: DateTime!
  }

  """Sign-in methods currently attached to the account (§9.2)."""
  type LoginMethods {
    hasPassword: Boolean!
    providers: [LinkedOAuthProvider!]!
    """False when removing any single method would strand the account."""
    canUnlinkProvider: Boolean!
  }

  extend type Query {
    me: User
    """
    Active org memberships for the current session.
    Anonymous / no-session clients receive an empty list (soft-auth, same pattern as me → null).
    """
    myMemberships: [OrgMembership!]!
    publicUser(id: ID!): PublicUser
    """Device/session list for the caller. Anonymous clients receive an empty list."""
    mySessions: [UserSession!]!
    """Available sign-in methods for the caller. Anonymous clients receive null."""
    myLoginMethods: LoginMethods
  }

  extend type Mutation {
    """
    Register. When CAPTCHA is enabled (CAPTCHA_PROVIDER=turnstile), captchaToken is required.
    """
    register(
      email: String!
      password: String!
      displayName: String!
      captchaToken: String
    ): AuthPayload!
    """
    Login. When CAPTCHA is enabled, captchaToken is required.
    """
    login(email: String!, password: String!, captchaToken: String): AuthPayload!
    logout: Boolean!
    logoutAll: Boolean!
    updateProfile(
      displayName: String
      bio: String
      skills: [String!]
      linkedInUrl: String
      githubUrl: String
      twitterUrl: String
    ): User!
    requestEmailVerificationCode(email: String!): EmailCodeRequestPayload!
    verifyEmailCode(challengeId: ID!, code: String!): Boolean!
    requestPasswordResetCode(email: String!): EmailCodeRequestPayload!
    verifyPasswordResetCode(challengeId: ID!, code: String!): PasswordResetCodePayload!
    completePasswordResetWithGrant(resetGrant: String!, newPassword: String!): Boolean!

    setLastUsedOrganization(orgId: ID!): Boolean!
    initiateOAuth(provider: OAuthProvider!): OAuthInitPayload!

    """
    Changes the password for the signed-in user. Requires the current password, rotates the
    caller's session cookie, and signs out every other session.
    """
    changePassword(currentPassword: String!, newPassword: String!): Boolean!

    """
    Revokes one of the caller's own sessions by its \`reference\` from \`mySessions\`.
    """
    revokeSession(reference: ID!): Boolean!

    """
    Starts an email change. The current address stays active until \`confirmEmailChange\`
    succeeds. \`currentPassword\` is required unless the account has no password, in which
    case the session must have authenticated recently.
    """
    requestEmailChange(
      newEmail: String!
      currentPassword: String
    ): EmailChangeRequestPayload!

    """
    Confirms a pending email change with the six-digit code sent to the new address.
    Rotates the caller's session cookie and signs out every other session.
    """
    confirmEmailChange(challengeId: ID!, code: String!): User!

    """
    Begins linking an additional OAuth provider to the signed-in account. Redirect the
    browser to \`authorizationUrl\`; the existing callback completes the link.
    """
    linkOAuthProvider(
      provider: OAuthProvider!
      currentPassword: String
    ): OAuthInitPayload!

    """
    Detaches an OAuth provider. Refused when it would remove the last sign-in method.
    """
    unlinkOAuthProvider(
      provider: OAuthProvider!
      currentPassword: String
    ): LoginMethods!

    """
    Opens a cancellable deletion grace window (§20.3). Nothing is scrubbed until it elapses,
    and the caller stays signed in so an unwanted request can be withdrawn. Requires the
    current password, or a recently authenticated session for accounts without one.
    """
    requestAccountDeletion(
      reason: String
      currentPassword: String
    ): AccountDeletionStatus!

    """Withdraws a pending deletion request while the grace window is still open."""
    cancelAccountDeletion: Boolean!
  }

  """
  State of the account-deletion grace window. Deletion is by pseudonymization: audit
  history, submission revisions and published results keep valid references.
  """
  type AccountDeletionStatus {
    pending: Boolean!
    requestedAt: DateTime
    scheduledFor: DateTime
  }

  type EmailChangeRequestPayload {
    ok: Boolean!
    """
    Handle for \`confirmEmailChange\`. Not a secret — the six-digit code sent to the new
    address is what authorises the change; without this the flow cannot be completed at all.
    """
    challengeId: ID!
    """When the verification code for the new address expires."""
    expiresAt: DateTime!
    """Masked new address, so a client can confirm where the code went."""
    pendingEmailHint: String!
  }

  type EmailCodeRequestPayload {
    ok: Boolean!
    """Always null in public responses; the challenge identifier is delivered out of band."""
    challengeId: ID
    """Public, configuration-driven resend cooldown. Does not reveal account state."""
    retryAfterSeconds: Int!
    """Earliest recommended resend time, calculated for every response identically."""
    nextRequestAt: DateTime!
  }

  type PasswordResetCodePayload {
    resetGrant: String!
    expiresAt: DateTime!
  }

  enum OAuthProvider {
    GOOGLE
    GITHUB
  }

  type OAuthInitPayload {
    authorizationUrl: String!
    state: String!
  }
`;
