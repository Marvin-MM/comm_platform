import { z } from "zod";

export const orgRegisterSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  slug: z
    .string()
    .trim()
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and hyphens")
    .optional()
    .or(z.literal("")),
  description: z.string().max(2000).optional(),
});

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(100).optional(),
  bio: z.string().max(2000).optional().nullable(),
  skills: z.array(z.string().min(1).max(40)).max(30).optional(),
  linkedInUrl: z.string().url("Invalid URL").optional().nullable().or(z.literal("")),
  githubUrl: z.string().url("Invalid URL").optional().nullable().or(z.literal("")),
  twitterUrl: z.string().url("Invalid URL").optional().nullable().or(z.literal("")),
});

export const createChallengeSchema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(200),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional()
    .or(z.literal("")),
  description: z.string().max(20000).optional(),
});

export const updateChallengeSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().max(20000).optional().nullable(),
  visibility: z.enum(["PUBLIC", "PRIVATE"]).optional(),
  startsAt: z.string().datetime().optional().nullable(),
  endsAt: z.string().datetime().optional().nullable(),
  submissionDeadline: z.string().datetime().optional().nullable(),
  tags: z.array(z.string().min(1).max(40)).max(20).optional(),
  allowMultipleTeams: z.boolean().optional(),
  resultsPublic: z.boolean().optional(),
  submissionsPublic: z.boolean().optional(),
  maxTeamSize: z.number().int().min(1).max(50).optional(),
});

export const createTeamSchema = z.object({
  name: z.string().trim().min(2, "Team name must be at least 2 characters").max(80),
});

export const joinTeamSchema = z.object({
  inviteToken: z.string().min(1, "Invite token is required"),
});

export const createSubmissionSchema = z.object({
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(200),
  summary: z.string().max(5000).optional().nullable(),
  techStack: z.array(z.string().min(1).max(40)).max(30).optional(),
  repoUrl: z.string().url("Invalid repository URL").optional().nullable().or(z.literal("")),
  deckUrl: z.string().url("Invalid deck URL").optional().nullable().or(z.literal("")),
  demoVideoUrl: z
    .string()
    .url("Invalid demo video URL")
    .optional()
    .nullable()
    .or(z.literal("")),
});

export const createAnnouncementSchema = z.object({
  title: z.string().trim().min(2).max(200),
  body: z.string().trim().min(1).max(20000),
  challengeId: z.string().uuid().optional().nullable(),
});

export const supportTicketSchema = z.object({
  type: z.string().min(1),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(200),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters")
    .max(10000),
});

export const invitationCodeSchema = z.object({
  maxUses: z.number().int().min(1).max(10000),
  expiresAt: z.string().datetime().optional().nullable(),
  role: z
    .enum(["OWNER", "ADMIN", "STAFF", "COMMUNITY_MEMBER"])
    .optional(),
});

export const directInviteSchema = z.object({
  email: z.string().email().max(320),
  role: z
    .enum(["OWNER", "ADMIN", "STAFF", "COMMUNITY_MEMBER"])
    .optional(),
});

export const submitScoreSchema = z.object({
  criterionId: z.string().uuid(),
  value: z.number(),
  comment: z.string().max(2000).optional().nullable(),
});
