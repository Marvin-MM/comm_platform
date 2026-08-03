/**
 * Process-local metrics (Prometheus text exposition).
 * Keep cardinality low: labels only for bounded enums (status, resource).
 */
export interface Metrics {
  inc(name: string, labels?: Readonly<Record<string, string>>, by?: number): void;
  setGauge(name: string, value: number, labels?: Readonly<Record<string, string>>): void;
  observe(name: string, valueMs: number, labels?: Readonly<Record<string, string>>): void;
  /** Prometheus text format body */
  renderPrometheus(): string;
}
