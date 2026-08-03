/**
 * Injectable clock — domain must never call `new Date()` directly.
 * Enables deterministic unit tests without mocking globals.
 */
export interface Clock {
  now(): Date;
}
