import { CardGridSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";

/** Public loading state (§30). Layout-stable so arrival does not shift the page. */
export default function PublicLoading() {
  return (
    <div className="mx-auto w-full max-w-7xl px-(--space-page-gutter) py-10">
      <CardGridSkeleton />
    </div>
  );
}
