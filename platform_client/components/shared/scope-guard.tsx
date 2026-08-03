"use client";

import {
  satisfiesScope,
  type OrgRole,
  type Scope,
} from "@/lib/auth/scopes";
import type { ReactNode } from "react";

type ScopeGuardProps = {
  required: Scope;
  authenticated: boolean;
  isSuperadmin?: boolean;
  orgRole?: OrgRole | null;
  children: ReactNode;
  fallback?: ReactNode;
};

/**
 * UX-only gate. Always pair with backend enforcement — never the security boundary.
 */
export function ScopeGuard({
  required,
  authenticated,
  isSuperadmin = false,
  orgRole = null,
  children,
  fallback = null,
}: ScopeGuardProps) {
  const ok = satisfiesScope(required, {
    authenticated,
    isSuperadmin,
    orgRole,
  });
  if (!ok) return <>{fallback}</>;
  return <>{children}</>;
}
