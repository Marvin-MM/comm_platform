import { mergeTypeDefs } from "@graphql-tools/merge";
import { makeExecutableSchema } from "@graphql-tools/schema";
import { GraphQLScalarType, Kind } from "graphql";
import { commonTypeDefs } from "./common.graphql";
import { identityTypeDefs } from "./identity.graphql";
import { organizationTypeDefs } from "./organization.graphql";
import { invitationTypeDefs } from "./invitation.graphql";
import { challengeTypeDefs } from "./challenge.graphql";
import { remainingTypeDefs } from "./remaining.graphql";
import { adminTypeDefs } from "./admin.graphql";
import { productizeTypeDefs } from "./productize.graphql";
import { participationTypeDefs } from "./participation.graphql";
import { mediaTypeDefs } from "./media.graphql";
import { resultsTypeDefs } from "./results.graphql";
import { engagementTypeDefs } from "./engagement.graphql";
import { identityResolvers } from "../resolvers/identity.resolvers";
import { organizationResolvers } from "../resolvers/organization.resolvers";
import { invitationResolvers } from "../resolvers/invitation.resolvers";
import { challengeResolvers } from "../resolvers/challenge.resolvers";
import { remainingResolvers } from "../resolvers/remaining.resolvers";
import { adminResolvers } from "../resolvers/admin.resolvers";
import { productizeResolvers } from "../resolvers/productize.resolvers";
import { participationResolvers } from "../resolvers/participation.resolvers";
import { mediaResolvers } from "../resolvers/media.resolvers";
import { resultsResolvers } from "../resolvers/results.resolvers";
import { engagementResolvers } from "../resolvers/engagement.resolvers";
import type { GraphQLContext } from "../context/GraphQLContext";
import { withRls } from "../context/withRls";

const DateTimeScalar = new GraphQLScalarType({
  name: "DateTime",
  serialize(value: unknown) {
    if (value instanceof Date) return value.toISOString();
    if (typeof value === "string") return value;
    throw new Error("DateTime must be a Date or ISO string");
  },
  parseValue(value: unknown) {
    if (typeof value === "string" || typeof value === "number") {
      return new Date(value);
    }
    throw new Error("DateTime must be a string or number");
  },
  parseLiteral(ast) {
    if (ast.kind === Kind.STRING) {
      return new Date(ast.value);
    }
    return null;
  },
});

const JSONScalar = new GraphQLScalarType({
  name: "JSON",
  serialize(value: unknown) {
    return value;
  },
  parseValue(value: unknown) {
    return value;
  },
  parseLiteral(ast) {
    if (ast.kind === Kind.STRING) {
      try {
        return JSON.parse(ast.value);
      } catch {
        return ast.value;
      }
    }
    return null;
  },
});

const rootResolvers = {
  DateTime: DateTimeScalar,
  JSON: JSONScalar,
  Query: {
    _health: () => "ok",
  },
  Mutation: {
    _ping: () => "pong",
  },
  Subscription: {
    _heartbeat: {
      subscribe: async function* () {
        yield { _heartbeat: "ok" };
      },
    },
  },
};

export function createSchema() {
  const typeDefs = mergeTypeDefs([
    commonTypeDefs,
    identityTypeDefs,
    organizationTypeDefs,
    invitationTypeDefs,
    challengeTypeDefs,
    remainingTypeDefs,
    adminTypeDefs,
    productizeTypeDefs,
    participationTypeDefs,
    mediaTypeDefs,
    resultsTypeDefs,
    engagementTypeDefs,
  ]);

  return makeExecutableSchema({
    typeDefs,
    resolvers: [
      rootResolvers,
      identityResolvers,
      organizationResolvers,
      invitationResolvers,
      challengeResolvers,
      remainingResolvers,
      adminResolvers,
      productizeResolvers,
      participationResolvers,
      mediaResolvers,
      resultsResolvers,
      engagementResolvers,
      // Field-level DataLoaders for N+1-prone relations
      {
        Announcement: {
          author: async (
            parent: { authorId: string },
            _: unknown,
            ctx: GraphQLContext,
          ) => {
            const user = await ctx.loaders.userById.load(parent.authorId);
            if (!user) return null;
            return {
              id: user.id,
              displayName: user.displayName,
              bio: user.bio,
              skills: [...user.skills],
              avatarUrl: user.avatarUrl,
              githubUrl: user.githubUrl,
            };
          },
        },
        Submission: {
          track: async (
            parent: { orgId: string; trackId?: string | null },
            _: unknown,
            ctx: GraphQLContext,
          ) => {
            if (!parent.trackId) return null;
            const t = await withRls(ctx, parent.orgId, (tx) =>
              ctx.container.challengeTrackRepository.findById(
                parent.orgId,
                parent.trackId!,
                tx,
              ),
            );
            if (!t) return null;
            return {
              id: t.id,
              orgId: t.orgId,
              challengeId: t.challengeId,
              name: t.name,
              description: t.description,
              createdAt: t.createdAt.toISOString(),
            };
          },
        },
      },
    ] as never,
  });
}

export type { GraphQLContext };
