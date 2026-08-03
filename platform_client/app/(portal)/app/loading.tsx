import { DashboardSkeleton } from "@/components/shared/loading-skeletons/list-skeleton";

/**
 * Portal loading state (§30).
 *
 * There was no `loading.tsx` anywhere in the application. Without one, a slow server component
 * leaves the previous route on screen with no indication anything is happening — which reads
 * as an unresponsive click, and gets clicked again.
 *
 * A layout-stable skeleton rather than a centred spinner: it reserves the space the content
 * will occupy, so arrival does not shift the page under a pointer that is already moving.
 */
export default function PortalLoading() {
  return <DashboardSkeleton />;
}
