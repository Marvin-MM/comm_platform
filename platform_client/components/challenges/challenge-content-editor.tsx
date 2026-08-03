"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";

import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { Surface, Section } from "@/components/design-system/layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { queryKeys } from "@/lib/backend/query-keys";
import { mapGraphqlErrorDetailed } from "@/lib/backend/errors";
import {
  useChallengeFaqsQuery,
  useChallengePrizesQuery,
  useDeleteChallengeFaqMutation,
  useDeleteChallengePrizeMutation,
  useUpsertChallengeFaqMutation,
  useUpsertChallengePrizeMutation,
} from "@/lib/graphql/generated/hooks";
import { useQueryClient } from "@tanstack/react-query";

/**
 * Prizes and FAQ editing (§17.4).
 *
 * Editable at any point in the challenge lifecycle, unlike tracks or rounds. Correcting a typo
 * in an FAQ answer while judging is under way is a legitimate and frequent need, and this
 * content is not an input to any rule — so no phase gate applies. Anything that *would* change
 * the rules lives elsewhere and keeps its gate.
 */
export function ChallengeContentEditor({
  orgId,
  challengeId,
}: {
  orgId: string;
  challengeId: string;
}) {
  return (
    <div className="space-y-6">
      <PrizesEditor orgId={orgId} challengeId={challengeId} />
      <FaqEditor orgId={orgId} challengeId={challengeId} />
    </div>
  );
}

function PrizesEditor({ orgId, challengeId }: { orgId: string; challengeId: string }) {
  const queryClient = useQueryClient();
  const key = queryKeys.challengePrizes(challengeId);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ rank: "1", title: "", valueLabel: "", description: "" });

  const prizes = useChallengePrizesQuery({ challengeId }, { queryKey: key });

  const upsert = useUpsertChallengePrizeMutation({
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: key });
      setAdding(false);
      setForm({ rank: "1", title: "", valueLabel: "", description: "" });
      toast.success("Prize saved");
    },
    onError: (error: unknown) => toast.error(mapGraphqlErrorDetailed(error).message),
  });

  const remove = useDeleteChallengePrizeMutation({
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: key });
      setPendingDelete(null);
      toast.success("Prize removed");
    },
    onError: (error: unknown) => toast.error(mapGraphqlErrorDetailed(error).message),
  });

  if (prizes.isLoading) return <ListSkeleton rows={3} />;
  if (prizes.isError) {
    return (
      <ErrorState
        message={mapGraphqlErrorDetailed(prizes.error).message}
        onRetry={() => void prizes.refetch()}
      />
    );
  }

  const items = prizes.data?.challengePrizes ?? [];

  return (
    <Section
      title="Prizes"
      description="Shown on the public challenge page. Free text, because not every prize is money."
      headingLevel={3}
      actions={
        !adding && (
          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setAdding(true)}>
            <Plus className="size-3.5" aria-hidden="true" />
            Add prize
          </Button>
        )
      }
    >
      {adding && (
        <Surface className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="prize-rank">Rank</Label>
              <Input
                id="prize-rank"
                type="number"
                min={1}
                value={form.rank}
                onChange={(e) => setForm({ ...form, rank: e.target.value })}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="prize-title">Title</Label>
              <Input
                id="prize-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="First place"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prize-value">Value</Label>
            <Input
              id="prize-value"
              value={form.valueLabel}
              onChange={(e) => setForm({ ...form, valueLabel: e.target.value })}
              placeholder="$5,000 · Mentorship · Cloud credits"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prize-description">Description</Label>
            <Textarea
              id="prize-description"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={!form.title.trim() || upsert.isPending}
              onClick={() =>
                upsert.mutateAsync({
                  orgId,
                  challengeId,
                  rank: Number(form.rank) || 1,
                  title: form.title.trim(),
                  valueLabel: form.valueLabel.trim() || null,
                  description: form.description.trim() || null,
                })
              }
            >
              Save prize
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
        </Surface>
      )}

      {items.length === 0 && !adding ? (
        <EmptyState
          title="No prizes listed"
          description="Add what entrants are competing for. It appears on the public challenge page."
        />
      ) : (
        <ul className="divide-y rounded-xl border">
          {items.map((prize) => (
            <li
              key={prize.id}
              className="flex flex-wrap items-start justify-between gap-3 px-4 py-(--space-row-pad-y)"
            >
              <div className="min-w-0">
                <p className="text-card-title font-medium">
                  <span className="mr-2 text-muted-foreground tabular-nums">
                    #{prize.rank}
                  </span>
                  {prize.title}
                </p>
                {prize.valueLabel && (
                  <p className="text-supporting text-muted-foreground">{prize.valueLabel}</p>
                )}
                {prize.description && (
                  <p className="text-caption text-muted-foreground">{prize.description}</p>
                )}
              </div>
              <Button
                variant="ghost"
                size="sm"
                aria-label={`Remove prize ${prize.title}`}
                onClick={() => setPendingDelete(prize.id)}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="Remove this prize?"
        description="It disappears from the public challenge page immediately."
        confirmLabel="Remove"
        variant="destructive"
        loading={remove.isPending}
        onConfirm={() =>
          pendingDelete && remove.mutateAsync({ orgId, prizeId: pendingDelete })
        }
      />
    </Section>
  );
}

function FaqEditor({ orgId, challengeId }: { orgId: string; challengeId: string }) {
  const queryClient = useQueryClient();
  const key = queryKeys.challengeFaqs(challengeId);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ question: "", answer: "" });

  const faqs = useChallengeFaqsQuery({ challengeId }, { queryKey: key });

  const upsert = useUpsertChallengeFaqMutation({
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: key });
      setAdding(false);
      setForm({ question: "", answer: "" });
      toast.success("FAQ entry saved");
    },
    onError: (error: unknown) => toast.error(mapGraphqlErrorDetailed(error).message),
  });

  const remove = useDeleteChallengeFaqMutation({
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: key });
      setPendingDelete(null);
      toast.success("FAQ entry removed");
    },
    onError: (error: unknown) => toast.error(mapGraphqlErrorDetailed(error).message),
  });

  if (faqs.isLoading) return <ListSkeleton rows={3} />;
  if (faqs.isError) {
    return (
      <ErrorState
        message={mapGraphqlErrorDetailed(faqs.error).message}
        onRetry={() => void faqs.refetch()}
      />
    );
  }

  const items = faqs.data?.challengeFaqs ?? [];

  return (
    <Section
      title="Frequently asked questions"
      description="Answer here once instead of in every support ticket."
      headingLevel={3}
      actions={
        !adding && (
          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setAdding(true)}>
            <Plus className="size-3.5" aria-hidden="true" />
            Add question
          </Button>
        )
      }
    >
      {adding && (
        <Surface className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="faq-question">Question</Label>
            <Input
              id="faq-question"
              value={form.question}
              onChange={(e) => setForm({ ...form, question: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="faq-answer">Answer</Label>
            <Textarea
              id="faq-answer"
              rows={4}
              value={form.answer}
              onChange={(e) => setForm({ ...form, answer: e.target.value })}
            />
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={!form.question.trim() || !form.answer.trim() || upsert.isPending}
              onClick={() =>
                upsert.mutateAsync({
                  orgId,
                  challengeId,
                  question: form.question.trim(),
                  answer: form.answer.trim(),
                })
              }
            >
              Save
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
        </Surface>
      )}

      {items.length === 0 && !adding ? (
        <EmptyState
          title="No questions yet"
          description="Add the things entrants keep asking."
        />
      ) : (
        <ul className="space-y-2">
          {items.map((faq) => (
            <li key={faq.id}>
              <Surface className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <p className="text-card-title font-medium">{faq.question}</p>
                  <p className="whitespace-pre-wrap text-supporting text-muted-foreground">
                    {faq.answer}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Remove question: ${faq.question}`}
                  onClick={() => setPendingDelete(faq.id)}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </Surface>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title="Remove this question?"
        description="It disappears from the public challenge page immediately."
        confirmLabel="Remove"
        variant="destructive"
        loading={remove.isPending}
        onConfirm={() => pendingDelete && remove.mutateAsync({ orgId, faqId: pendingDelete })}
      />
    </Section>
  );
}
