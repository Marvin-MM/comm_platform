import { permanentRedirect } from "next/navigation";

/**
 * `/app/profile` predates the settings surface and only ever offered a display name.
 *
 * A permanent redirect rather than a deletion: the path is in browser histories, bookmarks
 * and at least one nav entry, and a 404 for a URL that used to work is a worse outcome than
 * a redirect that keeps working forever.
 */
export default function ProfileRedirect(): never {
  permanentRedirect("/app/settings");
}
