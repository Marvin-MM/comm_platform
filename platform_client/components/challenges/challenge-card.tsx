import Link from "next/link";
import { StatusBadge } from "@/components/shared/status-badge";
import { CountdownTimer } from "@/components/shared/countdown-timer";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type ChallengeCardData = {
  id: string;
  title: string;
  slug: string;
  description?: string | null;
  administrativeStatus: string;
  operationalPhase: string;
  tags: string[];
  submissionDeadline?: string | null;
  endsAt?: string | null;
  orgId: string;
  orgName?: string;
  orgSlug?: string;
  href?: string;
};

type ChallengeCardProps = {
  challenge: ChallengeCardData;
  href?: string;
  className?: string;
};

export function ChallengeCard({
  challenge,
  href,
  className,
}: ChallengeCardProps) {
  const link =
    href ??
    (challenge.orgSlug
      ? `/organizations/${challenge.orgSlug}/challenges/${challenge.slug}`
      : `/challenges/${challenge.slug}`);

  const deadline = challenge.submissionDeadline ?? challenge.endsAt;

  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition hover:border-primary/30 hover:shadow-md",
        className,
      )}
    >
      <div
        className="h-28 bg-gradient-to-br from-primary/20 via-primary/5 to-chart-2/20"
        aria-hidden
      />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <StatusBadge status={challenge.operationalPhase} kind="challenge" />
          {deadline ? (
            <CountdownTimer target={deadline} label="Deadline" />
          ) : null}
        </div>
        <div>
          <h3 className="font-heading text-lg font-semibold leading-snug tracking-tight">
            <Link
              href={link}
              className="after:absolute after:inset-0 focus-visible:outline-none"
            >
              {challenge.title}
            </Link>
          </h3>
          {challenge.orgName ? (
            <p className="mt-1 text-sm text-muted-foreground">
              {challenge.orgName}
            </p>
          ) : null}
        </div>
        {challenge.description ? (
          <p className="line-clamp-2 text-sm text-muted-foreground">
            {challenge.description}
          </p>
        ) : null}
        {challenge.tags.length > 0 ? (
          <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
            {challenge.tags.slice(0, 4).map((tag) => (
              <Badge key={tag} variant="secondary" className="font-normal">
                {tag}
              </Badge>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  );
}
