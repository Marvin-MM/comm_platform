import { v7 as uuidv7 } from "uuid";
import type { IdGenerator } from "../../domain/shared-kernel/ports/IdGenerator";

export class UuidV7IdGenerator implements IdGenerator {
  generate(): string {
    return uuidv7();
  }
}
