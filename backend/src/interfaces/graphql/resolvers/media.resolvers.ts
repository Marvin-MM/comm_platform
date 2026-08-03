import { z } from "zod";
import { GraphQLError } from "graphql";
import type { GraphQLContext } from "../context/GraphQLContext";
import { assertOk } from "../errors/mapDomainError";
import { assertAuthenticated } from "../context/tenantScope";
import { METRICS } from "../../../infrastructure/observability/metricNames";

export const mediaResolvers = {
  Query: {
    submissionReceipt: async (
      _: unknown,
      args: {
        orgId: string;
        submissionId: string;
        revisionNumber?: number | null;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          submissionId: z.string().uuid(),
          revisionNumber: z.number().int().positive().nullable().optional(),
        })
        .parse(args);
      const revision = assertOk(
        await ctx.container.getSubmissionReceipt.execute({
          actorUserId: ctx.user?.id ?? null,
          ...input,
        }),
      );
      return receiptNode(revision, "SUBMITTED");
    },
  },
  Mutation: {
    createMediaUploadIntent: async (
      _: unknown,
      args: { orgId: string; submissionId: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          submissionId: z.string().uuid(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      const out = assertOk(
        await ctx.container.createMediaUploadIntent.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId: input.orgId,
          submissionId: input.submissionId,
        }),
      );
      return {
        intentId: out.intentId,
        expiresAt: out.expiresAt,
        upload: {
          cloudName: out.upload.cloudName,
          apiKey: out.upload.apiKey,
          timestamp: out.upload.timestamp,
          publicId: out.upload.publicId,
          folder: out.upload.folder,
          signature: out.upload.signature,
          eager: out.upload.eager ?? null,
          resourceType: out.upload.resourceType,
          allowedFormats: out.upload.allowedFormats,
          maxFileSize: out.upload.maxFileSize,
        },
      };
    },

    completeMediaUpload: async (
      _: unknown,
      args: {
        intentId: string;
        publicId: string;
        version: number;
        signature: string;
      },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          intentId: z.string().uuid(),
          publicId: z.string().min(1).max(512),
          version: z.number().int().positive(),
          signature: z.string().regex(/^[a-f0-9]{40}$/i),
        })
        .parse(args);
      const result = await ctx.container.completeMediaUpload.execute({
        actorUserId: ctx.user?.id ?? null,
        intentId: input.intentId,
        publicId: input.publicId,
        version: input.version,
        signature: input.signature,
      });
      if (!result.ok) {
        // §22.2 media verification failures. Labelled by the stable failure code, which is a
        // small fixed set — never the message, which is unbounded.
        ctx.container.metrics.inc(METRICS.mediaVerificationFailuresTotal, {
          reason: String(result.error.details?.code ?? result.error.code),
        });
      }
      const out = assertOk(result);
      return { assetId: out.assetId, secureUrl: out.secureUrl };
    },

    finalizeSubmission: async (
      _: unknown,
      args: { orgId: string; submissionId: string; reason?: string | null },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          submissionId: z.string().uuid(),
          reason: z.string().max(2000).nullable().optional(),
        })
        .parse(args);
      assertAuthenticated(ctx);
      const out = assertOk(
        await ctx.container.finalizeSubmission.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId: input.orgId,
          submissionId: input.submissionId,
          reason: input.reason ?? null,
        }),
      );
      return receiptNode(out, out.status);
    },

    reopenSubmission: async (
      _: unknown,
      args: { orgId: string; submissionId: string; reason: string },
      ctx: GraphQLContext,
    ) => {
      const input = z
        .object({
          orgId: z.string().uuid(),
          submissionId: z.string().uuid(),
          reason: z.string().min(3).max(2000),
        })
        .parse(args);
      assertAuthenticated(ctx);
      const out = assertOk(
        await ctx.container.reopenSubmission.execute({
          actorUserId: ctx.user?.id ?? null,
          orgId: input.orgId,
          submissionId: input.submissionId,
          reason: input.reason,
        }),
      );
      return { status: out.status };
    },
  },
};

function receiptNode(receipt: {
  revisionId?: string;
  id?: string;
  submissionId: string;
  revisionNumber: number;
  submittedAt?: Date;
  createdAt?: Date;
  submittedByUserId: string;
  submissionType: string;
  snapshot: Readonly<Record<string, unknown>>;
  rosterSnapshot: ReadonlyArray<{
    participantId: string;
    userId: string;
    role: string;
  }>;
  reason: string | null;
}, status: string) {
  const submittedAt = receipt.submittedAt ?? receipt.createdAt;
  if (!submittedAt) {
    throw new GraphQLError("Submission receipt timestamp is missing", {
      extensions: { code: "INTERNAL_ERROR" },
    });
  }
  return {
    revisionId: receipt.revisionId ?? receipt.id,
    submissionId: receipt.submissionId,
    revisionNumber: receipt.revisionNumber,
    status,
    submittedAt: submittedAt.toISOString(),
    submittedByUserId: receipt.submittedByUserId,
    submissionType: receipt.submissionType,
    snapshot: receipt.snapshot,
    rosterSnapshot: receipt.rosterSnapshot,
    reason: receipt.reason,
  };
}
