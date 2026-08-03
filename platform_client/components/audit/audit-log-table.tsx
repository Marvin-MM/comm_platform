"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatAbsolute, formatRelative } from "@/lib/dates/format";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";
import { Button } from "@/components/ui/button";
import { mapGraphqlError } from "@/lib/errors/map-graphql-error";
import {
  useAuditLogQuery,
  usePlatformAuditLogQuery,
} from "@/lib/graphql/generated/hooks";
import { queryKeys } from "@/lib/graphql/query-keys";
import { useState } from "react";

export function OrgAuditLogTable({ orgId }: { orgId: string }) {
  const [after, setAfter] = useState<string | null>(null);
  const query = useAuditLogQuery(
    { orgId, after, first: 30 },
    { queryKey: queryKeys.auditLog(orgId, after) },
  );

  return (
    <AuditRows
      loading={query.isLoading}
      error={query.error}
      onRetry={() => query.refetch()}
      edges={query.data?.auditLog.edges ?? []}
      hasNext={query.data?.auditLog.pageInfo.hasNextPage ?? false}
      endCursor={query.data?.auditLog.pageInfo.endCursor ?? null}
      onLoadMore={() =>
        setAfter(query.data?.auditLog.pageInfo.endCursor ?? null)
      }
    />
  );
}

export function PlatformAuditLogTable() {
  const [after, setAfter] = useState<string | null>(null);
  const query = usePlatformAuditLogQuery(
    { after, first: 30 },
    { queryKey: queryKeys.platformAuditLog(after) },
  );

  return (
    <AuditRows
      loading={query.isLoading}
      error={query.error}
      onRetry={() => query.refetch()}
      edges={query.data?.platformAuditLog.edges ?? []}
      hasNext={query.data?.platformAuditLog.pageInfo.hasNextPage ?? false}
      endCursor={query.data?.platformAuditLog.pageInfo.endCursor ?? null}
      onLoadMore={() =>
        setAfter(query.data?.platformAuditLog.pageInfo.endCursor ?? null)
      }
    />
  );
}

function AuditRows({
  loading,
  error,
  onRetry,
  edges,
  hasNext,
  onLoadMore,
}: {
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  edges: Array<{
    cursor: string;
    node: {
      id: string;
      action: string;
      entityType: string;
      entityId: string;
      actorUserId?: string | null;
      orgId?: string | null;
      diff: unknown;
      createdAt: string;
    };
  }>;
  hasNext: boolean;
  endCursor: string | null;
  onLoadMore: () => void;
}) {
  if (loading) return <ListSkeleton />;
  if (error) {
    return (
      <ErrorState message={mapGraphqlError(error)} onRetry={onRetry} />
    );
  }
  if (edges.length === 0) {
    return (
      <EmptyState
        title="No audit entries"
        description="Consequential actions will appear here."
      />
    );
  }

  return (
    <div className="space-y-3">
      {/*
        `ui/table` rather than a hand-rolled `<table>`. The primitive already existed and was
        unused while this file reimplemented it with different padding — exactly the
        one-off duplication §14.2 asks to consolidate.

        The wrapper scrolls horizontally on its own so a wide audit row never makes the whole
        page scroll sideways on a phone.
      */}
      <div className="overflow-x-auto rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Entity</TableHead>
              <TableHead>Actor</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {edges.map(({ node }) => (
              <TableRow key={node.id} className="align-top">
                <TableCell className="whitespace-nowrap text-caption text-muted-foreground">
                  <time dateTime={node.createdAt} title={formatAbsolute(node.createdAt)}>
                    {formatRelative(node.createdAt)}
                  </time>
                </TableCell>
                <TableCell className="font-medium">{node.action}</TableCell>
                <TableCell className="font-mono text-caption">
                  {node.entityType}:{node.entityId.slice(0, 8)}…
                </TableCell>
                <TableCell className="font-mono text-caption">
                  {node.actorUserId?.slice(0, 8) ?? "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {hasNext ? (
        <Button type="button" variant="outline" size="sm" onClick={onLoadMore}>
          Load more
        </Button>
      ) : null}
    </div>
  );
}
