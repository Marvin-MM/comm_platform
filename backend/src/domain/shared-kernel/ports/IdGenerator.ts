/**
 * Generates opaque unique identifiers for domain entities.
 * Prefer time-sortable IDs (UUID v7) in production adapters.
 */
export interface IdGenerator {
  generate(): string;
}
