export const commonTypeDefs = /* GraphQL */ `
  scalar DateTime
  scalar JSON

  type PageInfo {
    hasNextPage: Boolean!
    endCursor: String
  }

  type Query {
    _health: String!
  }

  type Mutation {
    _ping: String!
  }

  type Subscription {
    _heartbeat: String
  }
`;
