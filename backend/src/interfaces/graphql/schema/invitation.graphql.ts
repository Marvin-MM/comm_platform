export const invitationTypeDefs = /* GraphQL */ `
  type InvitationCode {
    id: ID!
    orgId: ID!
    codePrefix: String!
    role: OrgRole!
    maxUses: Int!
    usesCount: Int!
    expiresAt: DateTime
    createdAt: DateTime!
  }

  type InvitationCodeCreated {
    id: ID!
    code: String!
    codePrefix: String!
  }

  type InvitationCodeConnection {
    edges: [InvitationCodeEdge!]!
    pageInfo: PageInfo!
  }

  type InvitationCodeEdge {
    node: InvitationCode!
    cursor: String!
  }

  type DirectInvitation {
    id: ID!
    orgId: ID!
    email: String!
    role: OrgRole!
    expiresAt: DateTime!
    createdAt: DateTime!
  }

  type DirectInvitationConnection {
    edges: [DirectInvitationEdge!]!
    pageInfo: PageInfo!
  }

  type DirectInvitationEdge {
    node: DirectInvitation!
    cursor: String!
  }

  type InviteCodeValidity {
    valid: Boolean!
    orgName: String
  }

  type RedeemInviteResult {
    orgId: ID!
    membershipId: ID!
    alreadyMember: Boolean!
  }

  extend type Query {
    invitationCodes(orgId: ID!, after: String, first: Int = 20): InvitationCodeConnection!
    pendingDirectInvitations(orgId: ID!, after: String, first: Int = 20): DirectInvitationConnection!
    checkInvitationCode(code: String!): InviteCodeValidity!
  }

  extend type Mutation {
    createInvitationCode(orgId: ID!, maxUses: Int!, expiresAt: DateTime, role: OrgRole): InvitationCodeCreated!
    revokeInvitationCode(orgId: ID!, codeId: ID!): Boolean!
    redeemInvitationCode(code: String!): RedeemInviteResult!
    sendDirectInvitation(orgId: ID!, email: String!, role: OrgRole): DirectInvitation!
    acceptDirectInvitation(token: String!): RedeemInviteResult!
    revokeDirectInvitation(orgId: ID!, invitationId: ID!): Boolean!
  }
`;
