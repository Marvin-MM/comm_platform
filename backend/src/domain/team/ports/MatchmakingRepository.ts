import type { Transaction } from "../../shared-kernel/ports/UnitOfWork";
import type {
  MatchmakingAvailability,
  MatchmakingKind,
  MatchmakingPost,
  RemotePreference,
} from "../entities/MatchmakingPost";

/**
 * §22.1 browse filters, applied in the database.
 *
 * Filtering in the browser would mean shipping every post in the challenge to every client and
 * then paginating a filtered subset of an unfiltered page — which yields short pages and
 * missing results, not a filtered list.
 *
 * `skillsAny` and `languagesAny` are *any*-match: someone looking for a React developer is not
 * looking for one who knows only React.
 */
export interface MatchmakingFilter {
  readonly activeOnly: boolean;
  readonly kind?: MatchmakingKind | null;
  readonly skillsAny?: ReadonlyArray<string> | null;
  readonly languagesAny?: ReadonlyArray<string> | null;
  readonly timezone?: string | null;
  readonly availability?: MatchmakingAvailability | null;
  readonly remotePreference?: RemotePreference | null;
  readonly trackId?: string | null;
}

export interface MatchmakingRepository {
  save(post: MatchmakingPost, tx?: Transaction): Promise<void>;
  findById(
    orgId: string,
    id: string,
    tx?: Transaction,
  ): Promise<MatchmakingPost | null>;
  listByChallenge(
    orgId: string,
    challengeId: string,
    cursor: string | null,
    limit: number,
    filter: MatchmakingFilter,
    tx?: Transaction,
  ): Promise<{ items: ReadonlyArray<MatchmakingPost>; nextCursor: string | null }>;
}
