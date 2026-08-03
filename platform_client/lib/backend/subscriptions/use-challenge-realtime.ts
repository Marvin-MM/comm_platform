"use client";

import { subscribeSession } from "@/lib/auth/session-events";
import { queryKeys } from "@/lib/backend/query-keys";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "graphql-sse";
import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { print } from "graphql";
import { ChallengeRealtimeDocument } from "@/lib/graphql/generated/client/graphql";
import {
  assessSequence,
  realtimeDomains,
} from "./realtime-reconciliation";

export type RealtimeConnectionState =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "offline"
  | "authorization_expired"
  | "disconnected"
  | "failed";

const eventSchema = z.object({
  type: z.string().min(1).max(128),
  sequence: z.string().regex(/^\d+$/),
  orgId: z.string().nullable().optional(),
  challengeId: z.string().nullable().optional(),
  entityType: z.string().nullable().optional(),
  entityId: z.string().nullable().optional(),
  payload: z.unknown().optional(),
  occurredAt: z.string().datetime(),
});

const subscription = print(ChallengeRealtimeDocument);

export function useChallengeRealtime(
  orgId: string,
  challengeId: string,
  enabled = true,
) {
  const queryClient = useQueryClient();
  const endpoint = process.env.NEXT_PUBLIC_SSE_URL;
  const configured =
    process.env.NEXT_PUBLIC_REALTIME_MODE === "sse" && Boolean(endpoint);
  const [connectionState, setConnectionState] =
    useState<RealtimeConnectionState>(
      configured && enabled ? "connecting" : "disconnected",
    );
  const lastSequence = useRef<bigint | null>(null);

  const reconcile = useCallback(
    async (type?: string) => {
      const domains = realtimeDomains(type);
      const tasks: Array<Promise<unknown>> = [];
      if (domains.has("results")) {
        tasks.push(
          queryClient.invalidateQueries({
            queryKey: queryKeys.challengeResults(orgId, challengeId),
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.leaderboard(orgId, challengeId),
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.resultPreparation(orgId, challengeId),
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.resultSnapshotVersions(orgId, challengeId),
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.myScorecards(orgId, challengeId),
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.challengeScorecards(orgId, challengeId),
          }),
        );
      }
      if (domains.has("announcements")) {
        tasks.push(
          queryClient.invalidateQueries({
            queryKey: queryKeys.announcements(orgId, challengeId),
          }),
        );
      }
      if (domains.has("submissions")) {
        tasks.push(
          queryClient.invalidateQueries({
            queryKey: queryKeys.submissions(orgId, challengeId),
          }),
          queryClient.invalidateQueries({
            queryKey: queryKeys.teams(orgId, challengeId),
          }),
        );
      }
      tasks.push(
        queryClient.invalidateQueries({ queryKey: queryKeys.myWork }),
      );
      await Promise.all(tasks);
    },
    [challengeId, orgId, queryClient],
  );

  useEffect(() => {
    if (!enabled || !configured || !endpoint) {
      queueMicrotask(() => setConnectionState("disconnected"));
      return;
    }

    let disposed = false;
    if (!navigator.onLine) {
      queueMicrotask(() => {
        if (!disposed) setConnectionState("offline");
      });
    }
    const client = createClient({
      url: endpoint,
      credentials: "include",
      headers: {
        "x-requested-with": "platform-client",
      },
      retryAttempts: 20,
      retry: async (attempt) => {
        if (!navigator.onLine) {
          setConnectionState("offline");
          await new Promise<void>((resolve) =>
            window.addEventListener("online", () => resolve(), {
              once: true,
            }),
          );
        }
        if (disposed) return;
        setConnectionState(attempt === 0 ? "connecting" : "reconnecting");
        const base = Math.min(1_000 * 2 ** attempt, 30_000);
        const jitter = Math.floor(Math.random() * Math.max(1, base / 4));
        await new Promise((resolve) =>
          window.setTimeout(resolve, base + jitter),
        );
      },
    });

    const stop = client.subscribe<{
      challengeRealtime?: unknown;
    }>(
      { query: subscription, variables: { challengeId } },
      {
        next: (result) => {
          if (result.errors?.length) {
            const code = result.errors[0]?.extensions?.code;
            if (code === "UNAUTHENTICATED" || code === "UNAUTHORIZED") {
              setConnectionState("authorization_expired");
              return;
            }
            if (code === "FORBIDDEN") {
              setConnectionState("disconnected");
              return;
            }
            setConnectionState("failed");
            return;
          }
          const parsed = eventSchema.safeParse(
            result.data?.challengeRealtime,
          );
          if (!parsed.success) {
            setConnectionState("failed");
            void reconcile();
            return;
          }
          if (
            parsed.data.challengeId &&
            parsed.data.challengeId !== challengeId
          ) {
            return;
          }
          const sequence = assessSequence(
            lastSequence.current,
            parsed.data.sequence,
          );
          if (!sequence.accept) return;
          lastSequence.current = sequence.next;
          setConnectionState("connected");
          // Hints are deliberately non-authoritative. A gap and an ordinary
          // event both reconcile through authoritative queries.
          void reconcile(parsed.data.type);
        },
        error: (error) => {
          const status =
            error &&
            typeof error === "object" &&
            "response" in error &&
            error.response &&
            typeof error.response === "object" &&
            "status" in error.response
              ? error.response.status
              : undefined;
          setConnectionState(
            status === 401
              ? "authorization_expired"
              : navigator.onLine
                ? "failed"
                : "offline",
          );
        },
        complete: () => {
          if (!disposed) setConnectionState("disconnected");
        },
      },
      {
        connecting: (reconnecting) =>
          setConnectionState(reconnecting ? "reconnecting" : "connecting"),
        connected: (reconnected) => {
          setConnectionState("connected");
          if (reconnected) void reconcile();
        },
      },
    );

    const onOffline = () => setConnectionState("offline");
    const onOnline = () => {
      setConnectionState("reconnecting");
      void reconcile();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") void reconcile();
    };
    window.addEventListener("offline", onOffline);
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibility);
    const unsubscribeSession = subscribeSession((event) => {
      if (
        event.type === "logout" ||
        event.type === "session-expired" ||
        event.type === "security-change"
      ) {
        stop();
        client.dispose();
        setConnectionState("authorization_expired");
      }
    });

    return () => {
      disposed = true;
      stop();
      client.dispose();
      lastSequence.current = null;
      unsubscribeSession();
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibility);
      setConnectionState("disconnected");
    };
  }, [challengeId, configured, enabled, endpoint, reconcile]);

  return {
    connectionState,
    configured,
    live: connectionState === "connected",
  };
}
