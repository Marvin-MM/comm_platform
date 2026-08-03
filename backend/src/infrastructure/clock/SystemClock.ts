import type { Clock } from "../../domain/shared-kernel/ports/Clock";

export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}
