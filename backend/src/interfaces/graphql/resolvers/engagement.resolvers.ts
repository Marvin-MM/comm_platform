import { z } from "zod";
import type { GraphQLContext } from "../context/GraphQLContext";
import { assertOk } from "../errors/mapDomainError";
import { withRls } from "../context/withRls";
import { mapChallenge } from "../mapping/mapChallenge";
import type {
  ChallengeFaq,
  ChallengePrize,
} from "../../../domain/challenge/entities/ChallengeContent";
import type { Notification } from "../../../domain/notification/entities/Notification";
import { NOTIFICATION_CATEGORIES } from "../../../domain/notification/entities/Notification";

const uuid = z.string().uuid();
const category = z.enum(
  NOTIFICATION_CATEGORIES as unknown as [string, ...string[]],
);

function mapNotification(n: Notification) {
  return {
    id: n.id,
    orgId: n.orgId,
    challengeId: n.challengeId,
    category: n.category,
    title: n.title,
    body: n.body,
    linkPath: n.linkPath,
    readAt: n.readAt ? n.readAt.toISOString() : null,
    createdAt: n.createdAt.toISOString(),
  };
}

function mapPrize(p: ChallengePrize) {
  return {
    id: p.id,
    orgId: p.orgId,
    challengeId: p.challengeId,
    trackId: p.trackId,
    rank: p.rank,
    title: p.title,
    description: p.description,
    valueLabel: p.valueLabel,
    position: p.position,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

function mapFaq(f: ChallengeFaq) {
  return {
    id: f.id,
    orgId: f.orgId,
    challengeId: f.challengeId,
    question: f.question,
    answer: f.answer,
    position: f.position,
    createdAt: f.createdAt.toISOString(),
    updatedAt: f.updatedAt.toISOString(),
  };
}

export const engagementResolvers = {
  Query: {
    myNotifications: async (
      _: unknown,
      args: {
        after?: string | null;
        first?: number | null;
        unreadOnly?: boolean | null;
        category?: string | null;
      },
      ctx: GraphQLContext,
    ) => {
      const parsedCategory = args.category ? category.parse(args.category) : null;
      const page = assertOk(
        await ctx.container.listMyNotifications.execute({
          userId: ctx.user?.id ?? null,
          after: args.after ?? null,
          first: args.first ?? 20,
          unreadOnly: args.unreadOnly ?? false,
          category: parsedCategory as never,
        }),
      );

      // The badge counts the whole account, not this page — it is read in the header, which
      // has no notion of which page of the feed happens to be open.
      const unreadCount = assertOk(
        await ctx.container.countUnreadNotifications.execute(ctx.user?.id ?? null),
      );

      return {
        edges: page.items.map((item) => ({
          node: mapNotification(item),
          cursor: item.id,
        })),
        pageInfo: {
          hasNextPage: page.nextCursor !== null,
          endCursor: page.nextCursor,
        },
        unreadCount,
      };
    },

    unreadNotificationCount: async (
      _: unknown,
      __: unknown,
      ctx: GraphQLContext,
    ) => assertOk(await ctx.container.countUnreadNotifications.execute(ctx.user?.id ?? null)),

    savedChallenges: async (
      _: unknown,
      args: { after?: string | null; first?: number | null },
      ctx: GraphQLContext,
    ) => {
      const page = assertOk(
        await ctx.container.listSavedChallenges.execute({
          userId: ctx.user?.id ?? null,
          after: args.after ?? null,
          first: args.first ?? 20,
        }),
      );

      // Hydrated in one batch rather than per row. A saved list is rendered as cards, so the
      // challenge is effectively always requested, and a field resolver here would be a
      // guaranteed N+1 against an RLS-protected table.
      const challenges = await withRls(ctx, null, (tx) =>
        ctx.container.challengeRepository.findManyByIdsGlobal(
          page.items.map((item) => item.challengeId),
          tx,
        ),
      );
      const byId = new Map(challenges.map((c) => [c.id, c]));

      return page.items.map((item) => ({
        id: item.id,
        challengeId: item.challengeId,
        createdAt: item.createdAt.toISOString(),
        // Absent when the challenge stopped being visible after it was saved — unpublished,
        // or its organization closed. The save row survives; the card renders as unavailable
        // rather than the whole query failing.
        challenge: byId.has(item.challengeId)
          ? mapChallenge(byId.get(item.challengeId)!, ctx.container.clock.now())
          : null,
      }));
    },

    challengePrizes: async (
      _: unknown,
      args: { challengeId: string },
      ctx: GraphQLContext,
    ) => {
      const challengeId = uuid.parse(args.challengeId);
      const prizes = assertOk(
        await ctx.container.listChallengePrizes.execute({
          viewerUserId: ctx.user?.id ?? null,
          challengeId,
        }),
      );
      return prizes.map(mapPrize);
    },

    challengeFaqs: async (
      _: unknown,
      args: { challengeId: string },
      ctx: GraphQLContext,
    ) => {
      const challengeId = uuid.parse(args.challengeId);
      const faqs = assertOk(
        await ctx.container.listChallengeFaqs.execute({
          viewerUserId: ctx.user?.id ?? null,
          challengeId,
        }),
      );
      return faqs.map(mapFaq);
    },
  },

  Mutation: {
    markNotificationRead: async (
      _: unknown,
      args: { notificationId: string },
      ctx: GraphQLContext,
    ) =>
      assertOk(
        await ctx.container.markNotificationRead.execute({
          userId: ctx.user?.id ?? null,
          notificationId: uuid.parse(args.notificationId),
        }),
      ),

    markAllNotificationsRead: async (
      _: unknown,
      __: unknown,
      ctx: GraphQLContext,
    ) => {
      const result = assertOk(
        await ctx.container.markAllNotificationsRead.execute(ctx.user?.id ?? null),
      );
      return result.marked;
    },

    saveChallenge: async (
      _: unknown,
      args: { challengeId: string },
      ctx: GraphQLContext,
    ) => {
      assertOk(
        await ctx.container.saveChallenge.execute({
          userId: ctx.user?.id ?? null,
          challengeId: uuid.parse(args.challengeId),
        }),
      );
      return true;
    },

    unsaveChallenge: async (
      _: unknown,
      args: { challengeId: string },
      ctx: GraphQLContext,
    ) => {
      const result = assertOk(
        await ctx.container.unsaveChallenge.execute({
          userId: ctx.user?.id ?? null,
          challengeId: uuid.parse(args.challengeId),
        }),
      );
      return result.removed;
    },

    upsertChallengePrize: async (
      _: unknown,
      args: {
        orgId: string;
        challengeId: string;
        prizeId?: string | null;
        trackId?: string | null;
        rank?: number | null;
        title?: string | null;
        description?: string | null;
        valueLabel?: string | null;
        position?: number | null;
      },
      ctx: GraphQLContext,
    ) => {
      const orgId = uuid.parse(args.orgId);
      const challengeId = uuid.parse(args.challengeId);
      const { prizeId } = assertOk(
        await ctx.container.upsertChallengePrize.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId,
          challengeId,
          prizeId: args.prizeId ? uuid.parse(args.prizeId) : null,
          // `undefined` and `null` mean different things here: absent leaves the field alone,
          // explicit null clears it. Preserve that distinction rather than collapsing it.
          trackId: args.trackId === undefined ? undefined : args.trackId,
          rank: args.rank ?? null,
          title: args.title ?? null,
          description: args.description === undefined ? undefined : args.description,
          valueLabel: args.valueLabel === undefined ? undefined : args.valueLabel,
          position: args.position ?? null,
        }),
      );

      const prizes = assertOk(
        await ctx.container.listChallengePrizes.execute({
          viewerUserId: ctx.user?.id ?? null,
          challengeId,
        }),
      );
      const saved = prizes.find((p) => p.id === prizeId);
      if (!saved) {
        // Written but not readable back means the caller can manage the organization without
        // being able to view the challenge. Surface it rather than returning a fabricated row.
        throw new Error("Prize was saved but is not visible to the caller");
      }
      return mapPrize(saved);
    },

    deleteChallengePrize: async (
      _: unknown,
      args: { orgId: string; prizeId: string },
      ctx: GraphQLContext,
    ) => {
      assertOk(
        await ctx.container.deleteChallengePrize.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId: uuid.parse(args.orgId),
          prizeId: uuid.parse(args.prizeId),
        }),
      );
      return true;
    },

    upsertChallengeFaq: async (
      _: unknown,
      args: {
        orgId: string;
        challengeId: string;
        faqId?: string | null;
        question?: string | null;
        answer?: string | null;
        position?: number | null;
      },
      ctx: GraphQLContext,
    ) => {
      const orgId = uuid.parse(args.orgId);
      const challengeId = uuid.parse(args.challengeId);
      const { faqId } = assertOk(
        await ctx.container.upsertChallengeFaq.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId,
          challengeId,
          faqId: args.faqId ? uuid.parse(args.faqId) : null,
          question: args.question ?? null,
          answer: args.answer ?? null,
          position: args.position ?? null,
        }),
      );

      const faqs = assertOk(
        await ctx.container.listChallengeFaqs.execute({
          viewerUserId: ctx.user?.id ?? null,
          challengeId,
        }),
      );
      const saved = faqs.find((f) => f.id === faqId);
      if (!saved) {
        throw new Error("FAQ entry was saved but is not visible to the caller");
      }
      return mapFaq(saved);
    },

    deleteChallengeFaq: async (
      _: unknown,
      args: { orgId: string; faqId: string },
      ctx: GraphQLContext,
    ) => {
      assertOk(
        await ctx.container.deleteChallengeFaq.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId: uuid.parse(args.orgId),
          faqId: uuid.parse(args.faqId),
        }),
      );
      return true;
    },
  },
};
