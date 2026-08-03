"use client";

import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import {
  useActivateRubricMutation,
  useDefineRubricMutation,
  useRubricQuery,
} from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/graphql/query-keys";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";

type CriterionDraft = {
  key: string;
  name: string;
  description: string;
  maxScore: number;
  weight: number;
  sortOrder: number;
};

export function RubricEditor({
  orgId,
  challengeId,
}: {
  orgId: string;
  challengeId: string;
}) {
  const qc = useQueryClient();
  const rubric = useRubricQuery(
    { orgId, challengeId },
    { queryKey: queryKeys.rubric(orgId, challengeId) },
  );

  const [name, setName] = useState("Default rubric");
  const [activateOpen, setActivateOpen] = useState(false);
  const [criteria, setCriteria] = useState<CriterionDraft[]>([
    {
      key: "c0",
      name: "Impact",
      description: "",
      maxScore: 10,
      weight: 1,
      sortOrder: 0,
    },
  ]);

  useEffect(() => {
    const current = rubric.data?.rubric;
    if (current) {
      queueMicrotask(() => {
        setName(current.name);
        setCriteria(
          current.criteria.map((c, i) => ({
          key: c.id,
          name: c.name,
          description: c.description ?? "",
          maxScore: c.maxScore,
          weight: c.weight,
          sortOrder: c.sortOrder ?? i,
          })),
        );
      });
    }
  }, [rubric.data]);

  const define = useDefineRubricMutation({
    onSuccess: async () => {
      await qc.invalidateQueries({
        queryKey: queryKeys.rubric(orgId, challengeId),
      });
      toast.success("Rubric saved");
    },
    onError: (err) => toast.error(mapGraphqlError(err)),
  });
  const activate = useActivateRubricMutation({
    onSuccess: async () => {
      setActivateOpen(false);
      await qc.invalidateQueries({
        queryKey: queryKeys.rubric(orgId, challengeId),
      });
      toast.success("Rubric activated for judging");
    },
    onError: (error: unknown) =>
      toast.error(mapGraphqlError(error)),
  });

  if (rubric.isLoading) return <ListSkeleton rows={3} />;
  if (rubric.isError) {
    return (
      <ErrorState
        message={mapGraphqlError(rubric.error)}
        onRetry={() => rubric.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Label htmlFor="rubricName">Rubric name</Label>
        <Input
          id="rubricName"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Criteria</h3>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() =>
              setCriteria((prev) => [
                ...prev,
                {
                  key: `new-${Date.now()}`,
                  name: "",
                  description: "",
                  maxScore: 10,
                  weight: 1,
                  sortOrder: prev.length,
                },
              ])
            }
          >
            <Plus className="size-4" aria-hidden />
            Add criterion
          </Button>
        </div>

        {criteria.length === 0 ? (
          <EmptyState
            title="No criteria"
            description="Add at least one scoring criterion."
          />
        ) : (
          <ul className="space-y-4">
            {criteria.map((c, index) => (
              <li
                key={c.key}
                className="space-y-3 rounded-xl border bg-card p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-muted-foreground">
                    Criterion {index + 1}
                  </p>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    aria-label="Remove criterion"
                    onClick={() =>
                      setCriteria((prev) => prev.filter((x) => x.key !== c.key))
                    }
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Name</Label>
                    <Input
                      value={c.name}
                      onChange={(e) =>
                        setCriteria((prev) =>
                          prev.map((x) =>
                            x.key === c.key
                              ? { ...x, name: e.target.value }
                              : x,
                          ),
                        )
                      }
                      required
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Description</Label>
                    <Textarea
                      rows={2}
                      value={c.description}
                      onChange={(e) =>
                        setCriteria((prev) =>
                          prev.map((x) =>
                            x.key === c.key
                              ? { ...x, description: e.target.value }
                              : x,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Max score</Label>
                    <Input
                      type="number"
                      min={1}
                      value={c.maxScore}
                      onChange={(e) =>
                        setCriteria((prev) =>
                          prev.map((x) =>
                            x.key === c.key
                              ? { ...x, maxScore: Number(e.target.value) }
                              : x,
                          ),
                        )
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Weight</Label>
                    <Input
                      type="number"
                      step="0.1"
                      min={0}
                      value={c.weight}
                      onChange={(e) =>
                        setCriteria((prev) =>
                          prev.map((x) =>
                            x.key === c.key
                              ? { ...x, weight: Number(e.target.value) }
                              : x,
                          ),
                        )
                      }
                    />
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Button
        type="button"
        disabled={define.isPending || criteria.length === 0}
        onClick={() => {
          if (!name.trim()) {
            toast.error("Rubric name is required");
            return;
          }
          if (criteria.some((c) => !c.name.trim())) {
            toast.error("Every criterion needs a name");
            return;
          }
          define.mutate({
            orgId,
            challengeId,
            name: name.trim(),
            criteria: criteria.map((c, i) => ({
              name: c.name.trim(),
              description: c.description || null,
              maxScore: c.maxScore,
              weight: c.weight,
              sortOrder: i,
            })),
          });
        }}
      >
        {define.isPending ? "Saving…" : "Save rubric"}
      </Button>
      {rubric.data?.rubric?.status === "DRAFT" ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => setActivateOpen(true)}
        >
          Activate rubric
        </Button>
      ) : rubric.data?.rubric ? (
        <p className="text-sm text-muted-foreground">
          Rubric status: {rubric.data.rubric.status} · version{" "}
          {rubric.data.rubric.versionNumber}
        </p>
      ) : null}
      <ConfirmDialog
        open={activateOpen}
        onOpenChange={setActivateOpen}
        title="Activate this rubric?"
        description="Judges will score against this version. Review score ranges, precision, required criteria, and weights before activation."
        confirmLabel="Activate rubric"
        loading={activate.isPending}
        onConfirm={() => {
          const rubricId = rubric.data?.rubric?.id;
          if (rubricId) {
            activate.mutate({
              orgId,
              rubricId,
              reason: "Activated after organizer review",
            });
          }
        }}
      />
    </div>
  );
}
