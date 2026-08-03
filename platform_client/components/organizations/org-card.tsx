import Link from "next/link";
import Image from "next/image";
import { StatusBadge } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";
import { Building2 } from "lucide-react";

export type OrgCardData = {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  logoUrl?: string | null;
  status?: string;
  visibility?: string;
};

export function OrgCard({
  org,
  className,
}: {
  org: OrgCardData;
  className?: string;
}) {
  return (
    <article
      className={cn(
        "group relative flex gap-4 rounded-xl border bg-card p-5 shadow-sm transition hover:border-primary/30 hover:shadow-md",
        className,
      )}
    >
      <div className="relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
        {org.logoUrl ? (
          <Image
            src={org.logoUrl}
            alt={`${org.name} logo`}
            fill
            className="object-cover"
            sizes="56px"
          />
        ) : (
          <Building2 className="size-6 text-muted-foreground" aria-hidden />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate font-semibold tracking-tight">
            <Link
              href={`/organizations/${org.slug}`}
              className="after:absolute after:inset-0 focus-visible:outline-none"
            >
              {org.name}
            </Link>
          </h3>
          {org.status ? <StatusBadge status={org.status} kind="org" /> : null}
        </div>
        {org.description ? (
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
            {org.description}
          </p>
        ) : null}
        {org.visibility ? (
          <p className="mt-2 text-xs text-muted-foreground">
            {org.visibility === "PUBLIC" ? "Public" : "Private"} organization
          </p>
        ) : null}
      </div>
    </article>
  );
}
