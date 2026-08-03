"use client"

import { OtpCodeInput } from "@/components/auth/otp-code-input"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { mapGraphqlError } from "@/lib/backend/errors"
import { broadcastSession } from "@/lib/auth/session-events"
import { safeReturnPath } from "@/lib/security/safe-return-url"
import {
  useInitiateOAuthMutation,
  useLoginMutation,
  useRegisterMutation,
  useRequestEmailVerificationCodeMutation,
  useRequestPasswordResetCodeMutation,
  useVerifyEmailCodeMutation,
} from "@/lib/graphql/generated/hooks"
import { loginSchema, registerSchema } from "@/lib/validation/auth"
import { zodResolver } from "@hookform/resolvers/zod"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import type { z } from "zod"

export function LoginForm() {
  const router = useRouter()
  const search = useSearchParams()
  const next = safeReturnPath(search.get("next"), "/app")
  const oauthStatus = search.get("oauth")
  const [showPassword, setShowPassword] = useState(false)

  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  })

  const login = useLoginMutation({
    onSuccess: () => {
      toast.success("Signed in")
      router.push(next)
      router.refresh()
    },
    onError: (err: unknown) => {
      form.setError("root", { message: mapGraphqlError(err) })
    },
  })

  const oauth = useInitiateOAuthMutation({
    onSuccess: (data) => {
      window.location.href = data.initiateOAuth.authorizationUrl
    },
    onError: (err: unknown) => toast.error(mapGraphqlError(err)),
  })

  return (
    <div className="space-y-6">
      {oauthStatus ? (
        <p
          className="rounded-md border border-amber-500/40 bg-amber-500/5 p-3 text-sm"
          role="alert"
        >
          {oauthStatus === "unavailable"
            ? "The OAuth provider callback is temporarily unavailable. Try again or use email and password."
            : "OAuth sign-in could not be completed. The state may be invalid or expired; start the sign-in again."}
        </p>
      ) : null}
      <form
        className="space-y-4"
        onSubmit={form.handleSubmit((values) =>
          login.mutate({ ...values, captchaToken: null })
        )}
        noValidate
      >
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            {...form.register("email")}
          />
          {form.formState.errors.email ? (
            <p className="text-sm text-destructive" role="alert">
              {form.formState.errors.email.message}
            </p>
          ) : null}
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link
              href="/forgot-password"
              className="text-xs text-muted-foreground underline-offset-4 hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <div className="flex gap-2">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              {...form.register("password")}
            />
            <Button
              type="button"
              variant="outline"
              aria-pressed={showPassword}
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((visible) => !visible)}
            >
              {showPassword ? "Hide" : "Show"}
            </Button>
          </div>
          {form.formState.errors.password ? (
            <p className="text-sm text-destructive" role="alert">
              {form.formState.errors.password.message}
            </p>
          ) : null}
        </div>
        {form.formState.errors.root ? (
          <p className="text-sm text-destructive" role="alert">
            {form.formState.errors.root.message}
          </p>
        ) : null}
        <Button type="submit" className="w-full" disabled={login.isPending}>
          {login.isPending ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-card px-2 text-muted-foreground">
            Or continue with
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={oauth.isPending}
          onClick={() => oauth.mutate({ provider: "GOOGLE" })}
        >
          Google
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={oauth.isPending}
          onClick={() => oauth.mutate({ provider: "GITHUB" })}
        >
          GitHub
        </Button>
      </div>

      <p className="text-center text-sm text-muted-foreground">
        No account?{" "}
        <Link
          href="/register"
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          Register
        </Link>
      </p>
    </div>
  )
}

export function RegisterForm() {
  const router = useRouter()
  const [showPassword, setShowPassword] = useState(false)
  const form = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: "", password: "", displayName: "" },
  })

  const registerMut = useRegisterMutation({
    onSuccess: () => {
      toast.success("Account created — verify your email with a 6-digit code")
      router.push("/verify-email")
      router.refresh()
    },
    onError: (err: unknown) => {
      form.setError("root", { message: mapGraphqlError(err) })
    },
  })

  return (
    <form
      className="space-y-4"
      onSubmit={form.handleSubmit((values) =>
        registerMut.mutate({ ...values, captchaToken: null })
      )}
      noValidate
    >
      <div className="space-y-2">
        <Label htmlFor="displayName">Display name</Label>
        <Input
          id="displayName"
          autoComplete="name"
          {...form.register("displayName")}
        />
        {form.formState.errors.displayName ? (
          <p className="text-sm text-destructive" role="alert">
            {form.formState.errors.displayName.message}
          </p>
        ) : null}
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          {...form.register("email")}
        />
        {form.formState.errors.email ? (
          <p className="text-sm text-destructive" role="alert">
            {form.formState.errors.email.message}
          </p>
        ) : null}
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Password</Label>
        <div className="flex gap-2">
          <Input
            id="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            {...form.register("password")}
          />
          <Button
            type="button"
            variant="outline"
            aria-pressed={showPassword}
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword((visible) => !visible)}
          >
            {showPassword ? "Hide" : "Show"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          At least 10 characters with letters and numbers.
        </p>
        {form.formState.errors.password ? (
          <p className="text-sm text-destructive" role="alert">
            {form.formState.errors.password.message}
          </p>
        ) : null}
      </div>
      {form.formState.errors.root ? (
        <p className="text-sm text-destructive" role="alert">
          {form.formState.errors.root.message}
        </p>
      ) : null}
      <Button type="submit" className="w-full" disabled={registerMut.isPending}>
        {registerMut.isPending ? "Creating…" : "Create account"}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </form>
  )
}

export function ForgotPasswordForm() {
  const [nextRequestAt, setNextRequestAt] = useState<string | null>(null)
  const secondsRemaining = useResendCooldown(nextRequestAt)
  const form = useForm<{ email: string }>({
    defaultValues: { email: "" },
  })
  const mut = useRequestPasswordResetCodeMutation({
    onSuccess: (data) => {
      setNextRequestAt(data.requestPasswordResetCode.nextRequestAt)
      toast.success(
        "If that email is registered, a 6-digit code has been sent."
      )
    },
    onError: (err: unknown) => toast.error(mapGraphqlError(err)),
  })

  return (
    <form
      className="space-y-4"
      onSubmit={form.handleSubmit((v) => mut.mutate({ email: v.email }))}
    >
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" required {...form.register("email")} />
      </div>
      <Button
        type="submit"
        className="w-full"
        disabled={mut.isPending || secondsRemaining > 0}
      >
        {mut.isPending
          ? "Sending…"
          : secondsRemaining > 0
            ? `Send again in ${secondsRemaining}s`
            : nextRequestAt
              ? "Send another code"
              : "Send code"}
      </Button>
      {nextRequestAt ? (
        <p className="text-xs text-muted-foreground">
          For your privacy, the same resend schedule is shown for every email
          address.
        </p>
      ) : null}
      <p className="text-center text-sm">
        <Link
          href="/reset-password"
          className="underline-offset-4 hover:underline"
        >
          I already have a code
        </Link>
      </p>
    </form>
  )
}

/** Three-stage password reset: code verify (grant cookie) → new password */
export function ResetPasswordForm() {
  const router = useRouter()
  const [step, setStep] = useState<"code" | "password">("code")
  const [challengeId, setChallengeId] = useState("")
  const [code, setCode] = useState("")
  const [password, setPassword] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await fetch("/api/auth/password-reset/verify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-graphql-csrf": "1",
        },
        body: JSON.stringify({ challengeId, code }),
      })
      const json = (await res.json()) as {
        ok?: boolean
        message?: string
      }
      if (!res.ok || !json.ok) {
        setError(json.message ?? "Invalid or expired code")
        return
      }
      setStep("password")
      toast.success("Code verified — set a new password")
    } catch {
      setError("Network error")
    } finally {
      setBusy(false)
    }
  }

  async function complete(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await fetch("/api/auth/password-reset/complete", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-graphql-csrf": "1",
        },
        body: JSON.stringify({ newPassword: password }),
      })
      const json = (await res.json()) as {
        ok?: boolean
        message?: string
      }
      if (!res.ok || !json.ok) {
        setError(json.message ?? "Could not update password")
        return
      }
      broadcastSession({ type: "security-change" })
      toast.success("Password updated. Other sessions were revoked. Sign in.")
      router.push("/login")
    } catch {
      setError("Network error")
    } finally {
      setBusy(false)
    }
  }

  if (step === "password") {
    return (
      <form className="space-y-4" onSubmit={complete}>
        <div className="space-y-2">
          <Label htmlFor="newPassword">New password</Label>
          <Input
            id="newPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            At least 10 characters with letters and numbers.
          </p>
        </div>
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Updating…" : "Update password"}
        </Button>
      </form>
    )
  }

  return (
    <form className="space-y-4" onSubmit={verifyCode}>
      <div className="space-y-2">
        <Label htmlFor="challengeId">Challenge ID</Label>
        <Input
          id="challengeId"
          className="font-mono text-xs"
          value={challengeId}
          onChange={(e) => setChallengeId(e.target.value)}
          required
          placeholder="From your email message"
        />
      </div>
      <OtpCodeInput value={code} onChange={setCode} autoFocus />
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <Button
        type="submit"
        className="w-full"
        disabled={busy || code.length !== 6}
      >
        {busy ? "Verifying…" : "Verify code"}
      </Button>
    </form>
  )
}

export function VerifyEmailForm({ defaultEmail }: { defaultEmail?: string }) {
  const router = useRouter()
  const [email, setEmail] = useState(defaultEmail ?? "")
  const [requested, setRequested] = useState(false)
  const [challengeId, setChallengeId] = useState("")
  const [code, setCode] = useState("")
  const [nextRequestAt, setNextRequestAt] = useState<string | null>(null)
  const secondsRemaining = useResendCooldown(nextRequestAt)

  const request = useRequestEmailVerificationCodeMutation({
    onSuccess: (data) => {
      setRequested(true)
      setNextRequestAt(data.requestEmailVerificationCode.nextRequestAt)
      toast.success(
        "If verification is needed, a code was sent (check your email)."
      )
    },
    onError: (err: unknown) => toast.error(mapGraphqlError(err)),
  })

  const verify = useVerifyEmailCodeMutation({
    onSuccess: () => {
      toast.success("Email verified")
      router.push("/app")
      router.refresh()
    },
    onError: (err: unknown) => toast.error(mapGraphqlError(err)),
  })

  return (
    <div className="space-y-4">
      {!requested ? (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            request.mutate({ email })
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={request.isPending}>
            Send verification code
          </Button>
        </form>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (!challengeId || code.length !== 6) return
            verify.mutate({ challengeId, code })
          }}
        >
          <p className="text-sm text-muted-foreground">
            Enter the challenge ID and six-digit code from the email. For
            privacy, the request response does not return the challenge ID.
          </p>
          <div className="space-y-2">
            <Label htmlFor="verificationChallengeId">Challenge ID</Label>
            <Input
              id="verificationChallengeId"
              value={challengeId}
              onChange={(event) => setChallengeId(event.target.value)}
              autoComplete="off"
              required
            />
          </div>
          <OtpCodeInput value={code} onChange={setCode} autoFocus />
          <Button
            type="submit"
            className="w-full"
            disabled={
              verify.isPending || code.length !== 6 || !challengeId.trim()
            }
          >
            {verify.isPending ? "Verifying…" : "Verify email"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={() => request.mutate({ email })}
            disabled={request.isPending || secondsRemaining > 0}
          >
            {request.isPending
              ? "Sending…"
              : secondsRemaining > 0
                ? `Resend available in ${secondsRemaining}s`
                : "Resend code"}
          </Button>
          <p className="text-xs text-muted-foreground">
            The resend schedule is configuration-driven and identical for every
            account state.
          </p>
        </form>
      )}
    </div>
  )
}

function useResendCooldown(nextRequestAt: string | null) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!nextRequestAt || new Date(nextRequestAt).getTime() <= Date.now())
      return
    const timer = window.setInterval(() => setNow(Date.now()), 1_000)
    return () => window.clearInterval(timer)
  }, [nextRequestAt])

  if (!nextRequestAt) return 0
  return Math.max(
    0,
    Math.ceil((new Date(nextRequestAt).getTime() - now) / 1_000)
  )
}
