import { ListSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";

/** Admin loading state (§30). Row-shaped, matching what these screens actually render. */
export default function AdminLoading() {
  return <ListSkeleton rows={8} />;
}
