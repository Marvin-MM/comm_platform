import { handleOAuthCallback } from "@/lib/auth/oauth-callback-route";
import type { NextRequest } from "next/server";

export function GET(request: NextRequest) {
  return handleOAuthCallback(request, "google");
}
