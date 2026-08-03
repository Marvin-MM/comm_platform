import {
  UnauthorizedError,
  type DomainError,
} from "../../domain/shared-kernel/errors/DomainError";
import type { UnitOfWork } from "../../domain/shared-kernel/ports/UnitOfWork";
import { err, ok, type Result } from "../../domain/shared-kernel/result/Result";
import type { MyWorkQuery, MyWorkView } from "./MyWorkQuery";

export class GetMyWorkUseCase {
  constructor(
    private readonly query: MyWorkQuery,
    private readonly uow: UnitOfWork,
  ) {}

  async execute(
    actorUserId: string | null,
  ): Promise<Result<MyWorkView, DomainError>> {
    if (!actorUserId) return err(new UnauthorizedError("Not authenticated"));
    return this.uow.run(
      { userId: actorUserId, orgId: null, isSuperadmin: false },
      async (tx) => ok(await this.query.get(actorUserId, tx)),
    );
  }
}
