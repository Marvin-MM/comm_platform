import { z } from "zod";

/** Mirrors backend Email value object + RegisterUserUseCase / LoginUseCase. */
export const emailSchema = z
  .string()
  .trim()
  .min(1, "Email is required")
  .max(320, "Email must be at most 320 characters")
  .email("Invalid email format")
  .transform((v) => v.toLowerCase());

/** Mirrors assertPasswordStrength in backend PasswordHash. */
export const passwordSchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(128, "Password must be at most 128 characters")
  .refine((p) => /[a-zA-Z]/.test(p) && /[0-9]/.test(p), {
    message: "Password must contain letters and numbers",
  });

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, "Display name is required")
  .max(100, "Display name must be at most 100 characters");

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  displayName: displayNameSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const requestPasswordResetSchema = z.object({
  email: emailSchema,
});

export const completePasswordResetSchema = z.object({
  token: z.string().min(1, "Reset token is required"),
  newPassword: passwordSchema,
});

export const verifyEmailSchema = z.object({
  token: z.string().min(1, "Verification token is required"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
