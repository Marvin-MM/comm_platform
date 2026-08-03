"use client";

import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import {
  useAssignJudgeMutation,
  useJudgeAssignmentsQuery,
  useOrganizationMembersQuery,
} from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/graphql/query-keys";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

export function JudgesAdmin({
  orgId,
  challengeId,
}: {
  orgId: string;
  challengeId: string;
}) {
  const qc = useQueryClient();
  const [judgeUserId, setJudgeUserId] = useState("");
  const [submissionId, setSubmissionId] = useState("");

  const assignments = useJudgeAssignmentsQuery(
    { orgId, challengeId },
    { queryKey: queryKeys.judgeAssignments(orgId, challengeId) },
  );
  const members = useOrganizationMembersQuery(
    { orgId, first: 100 },
    { queryKey: queryKeys.organizationMembers(orgId) },
  );

  const assign = useAssignJudgeMutation({
    onSuccess: async () => {
      await qc.invalidateQueries({
        queryKey: queryKeys.judgeAssignments(orgId, challengeId),
      });
      await qc.invalidateQueries({
        queryKey: queryKeys.myJudgeAssignments(orgId, challengeId),
      });
      setSubmissionId("");
      toast.success("Judge assigned");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });

  if (assignments.isLoading) return <ListSkeleton />;
  if (assignments.isError) {
    return <ErrorState message={mapGraphqlError(assignments.error)} />;
  }

  const rows = assignments.data?.judgeAssignments ?? [];
  const memberRows =
    members.data?.organizationMembers.edges.map((e) => e.node) ?? [];

  return (
    <div className="space-y-6">
      <form
        className="space-y-3 rounded-xl border bg-card p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!judgeUserId) {
            toast.error("Select a judge");
            return;
          }
          assign.mutate({
            orgId,
            challengeId,
            judgeUserId,
            submissionId: submissionId || null,
          });
        }}
      >
        <h3 className="font-semibold">Assign judge</h3>
        <div className="space-y-1.5">
          <Label htmlFor="judgeUserId">Judge (member user ID)</Label>
          <select
            id="judgeUserId"
            className="flex h-9 w-full rounded-md border bg-transparent px-3 text-sm font-mono"
            value={judgeUserId}
            onChange={(e) => setJudgeUserId(e.target.value)}
          >
            <option value="">Select member…</option>
            {memberRows.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.userId} ({m.role})
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="submissionId">
            Submission ID (optional — blank = whole challenge)
          </Label>
          <Input
            id="submissionId"
            className="font-mono text-xs"
            value={submissionId}
            onChange={(e) => setSubmissionId(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={assign.isPending}>
          Assign
        </Button>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          title="No judge assignments"
          description="Assign org members as judges for this challenge."
        />
      ) : (
        <ul className="space-y-2">
          {rows.map((a) => (
            <li
              key={a.id}
              className="rounded-lg border bg-card p-3 text-sm font-mono"
            >
              <p>user {a.userId}</p>
              <p className="text-xs text-muted-foreground">
                {a.submissionId
                  ? `submission ${a.submissionId}`
                  : "challenge-wide"}{" "}
                · {new Date(a.createdAt).toLocaleString()}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
