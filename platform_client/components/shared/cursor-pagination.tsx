"use client";

import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

type CursorPaginationProps = {
  hasNextPage: boolean;
  hasPreviousPage?: boolean;
  onNext: () => void;
  onPrevious?: () => void;
  loading?: boolean;
};

export function CursorPagination({
  hasNextPage,
  hasPreviousPage,
  onNext,
  onPrevious,
  loading,
}: CursorPaginationProps) {
  if (!hasNextPage && !hasPreviousPage) return null;

  return (
    <nav
      className="flex items-center justify-between gap-4 pt-4"
      aria-label="Pagination"
    >
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!hasPreviousPage || loading || !onPrevious}
        onClick={onPrevious}
      >
        <ChevronLeft className="size-4" aria-hidden />
        Previous
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!hasNextPage || loading}
        onClick={onNext}
      >
        Next
        <ChevronRight className="size-4" aria-hidden />
      </Button>
    </nav>
  );
}
