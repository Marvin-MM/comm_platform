import * as argon2 from "argon2";
import type { PasswordHasher } from "../../../domain/identity/ports/PasswordHasher";
import { PasswordHash } from "../../../domain/identity/value-objects/PasswordHash";

export interface Argon2Config {
  readonly memoryCost: number;
  readonly timeCost: number;
  readonly parallelism: number;
}

export class Argon2PasswordHasher implements PasswordHasher {
  constructor(private readonly config: Argon2Config) {}

  async hash(plain: string): Promise<PasswordHash> {
    const hash = await argon2.hash(plain, {
      type: argon2.argon2id,
      memoryCost: this.config.memoryCost,
      timeCost: this.config.timeCost,
      parallelism: this.config.parallelism,
    });
    return PasswordHash.fromTrusted(hash);
  }

  async verify(plain: string, hash: PasswordHash): Promise<boolean> {
    try {
      return await argon2.verify(hash.value, plain);
    } catch {
      return false;
    }
  }
}
