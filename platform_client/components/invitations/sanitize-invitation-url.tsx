"use client";

import { useEffect } from "react";

export function SanitizeInvitationUrl({ path }: { path: string }) {
  useEffect(() => {
    window.history.replaceState(null, "", path);
  }, [path]);
  return null;
}
