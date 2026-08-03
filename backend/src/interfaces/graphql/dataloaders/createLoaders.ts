import DataLoader from "dataloader";
import type { AppContainer } from "../../../composition-root/container";
import type { User } from "../../../domain/identity/entities/User";
import type { Org } from "../../../domain/organization/entities/Org";
import type { Challenge } from "../../../domain/challenge/entities/Challenge";

/**
 * Per-request DataLoaders for N+1-prone relations.
 * Always load under RLS-aware repository methods when org-scoped.
 */
export interface GraphQLLoaders {
  readonly userById: DataLoader<string, User | null>;
  readonly orgById: DataLoader<string, Org | null>;
  readonly challengeById: DataLoader<string, Challenge | null>;
}

export function createLoaders(container: AppContainer): GraphQLLoaders {
  return {
    userById: new DataLoader(async (ids) => {
      const users = await Promise.all(
        ids.map((id) => container.userRepository.findById(id)),
      );
      return users;
    }),
    orgById: new DataLoader(async (ids) => {
      // Public/superadmin path — list without org context uses RLS public rules
      const orgs = await Promise.all(
        ids.map((id) => container.orgRepository.findById(id)),
      );
      return orgs;
    }),
    challengeById: new DataLoader(async (ids) => {
      const challenges = await Promise.all(
        ids.map((id) => container.challengeRepository.findByIdGlobal(id)),
      );
      return challenges;
    }),
  };
}
