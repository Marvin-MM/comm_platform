export const organizationTypeDefs = /* GraphQL */ `
  """
  Mirrors the domain union in \`domain/organization/entities/Org.ts\`. \`CLOSED\` is terminal
  (§20.3) and must be listed here: \`closeOrganization\` returns \`Organization!\`, so a missing
  member would let the mutation commit and then fail while serialising its own response, and
  every later read of that organization would fail too. \`test/contract/enumParity\` pins the
  two definitions together.
  """
  enum OrgStatus {
    PENDING_ACTIVATION
    ACTIVE
    SUSPENDED
    REJECTED
    CLOSED
  }

  enum OrgVisibility {
    PUBLIC
    PRIVATE
  }

  type Organization {
    id: ID!
    name: String!
    slug: String!
    description: String
    logoUrl: String
    status: OrgStatus!
    visibility: OrgVisibility!
    createdAt: DateTime!
    """
    When the organization was most recently suspended (§28.2).

    Retained after reinstatement so an audit view can show the history. Present without regard
    to current status; read \`status\` to know whether the suspension is in force.
    """
    suspendedAt: DateTime
    "The reason given at suspension. Visible to organization admins and platform staff only."
    suspensionReason: String
    "Set exactly when \`status\` is CLOSED. Terminal (§20.3)."
    closedAt: DateTime
    """
    What a suspension currently prevents, in the platform's own words.

    Returned by the server rather than hard-coded in the client so the consequences a
    confirmation dialog states cannot drift away from what the capability policy actually
    enforces. Empty when the organization is not suspended.
    """
    suspensionEffects: [String!]!
  }

  type OrganizationConnection {
    edges: [OrganizationEdge!]!
    pageInfo: PageInfo!
  }

  type OrganizationEdge {
    node: Organization!
    cursor: String!
  }

  type OrgMembershipConnection {
    edges: [OrgMembershipEdge!]!
    pageInfo: PageInfo!
  }

  type OrgMembershipEdge {
    node: OrgMembership!
    cursor: String!
  }

  extend type Query {
    publicOrganizations(search: String, after: String, first: Int = 20): OrganizationConnection!
    publicOrganization(id: ID, slug: String): Organization
    organization(id: ID!): Organization
    pendingOrganizations(after: String, first: Int = 20): OrganizationConnection!
    organizationMembers(orgId: ID!, after: String, first: Int = 50): OrgMembershipConnection!
  }

  extend type Mutation {
    registerOrganization(name: String!, slug: String, description: String): Organization!
    activateOrganization(orgId: ID!, reason: String): Organization!
    rejectOrganization(orgId: ID!, reason: String): Organization!
    suspendOrganization(orgId: ID!, reason: String): Organization!
    updateOrganization(
      orgId: ID!
      name: String
      description: String
      logoUrl: String
      visibility: OrgVisibility
    ): Organization!
    changeMemberRole(orgId: ID!, userId: ID!, role: OrgRole!): OrgMembership!
    removeMember(orgId: ID!, userId: ID!): Boolean!
    leaveOrganization(orgId: ID!): Boolean!
  }
`;
