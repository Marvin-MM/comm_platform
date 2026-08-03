import type { Metrics } from "../../domain/shared-kernel/ports/Metrics";

/**
 * Default latency buckets in milliseconds.
 *
 * Spans sub-millisecond cache reads through multi-second worker jobs, which is the range this
 * service actually operates in. Prometheus histograms are cumulative, so `+Inf` is implicit.
 */
const DEFAULT_BUCKETS_MS: ReadonlyArray<number> = [
  1, 5, 10, 25, 50, 100, 250, 500, 1_000, 2_500, 5_000, 10_000, 30_000,
];

/**
 * Per-metric bucket overrides for series whose useful range differs from request latency.
 */
const BUCKETS_BY_METRIC: Readonly<Record<string, ReadonlyArray<number>>> = {
  // Queue and outbox age is measured in seconds of backlog, not milliseconds of work.
  outbox_oldest_pending_age_seconds: [1, 5, 15, 30, 60, 300, 900, 3_600, 21_600],
  queue_job_age_seconds: [1, 5, 15, 30, 60, 300, 900, 3_600, 21_600],
};

/**
 * Cap on distinct label combinations per metric family.
 *
 * §22.1 requires bounded label cardinality. A bug that puts an unbounded value in a label
 * would otherwise grow this map without limit and eventually exhaust memory; past the cap,
 * further combinations collapse into a single `__overflow__` series so the metric stays
 * usable and the problem is visible rather than fatal.
 */
const MAX_SERIES_PER_METRIC = 200;

/** Values that must never appear in a label (§22.1). */
const EMAIL_PATTERN = /@/;
const MAX_LABEL_VALUE_LENGTH = 60;

/**
 * Matches identifier-shaped values generally rather than one exact UUID grammar.
 *
 * Ids reach call sites in many shapes — canonical UUIDs, UUIDs with a stray character,
 * hex digests, base64url tokens — and an earlier version that only recognised a strict v4
 * UUID let every near-miss through as its own time series. Any sufficiently long run of
 * hex/base64url characters is treated as an identifier.
 */
const IDENTIFIER_PATTERN = /^[0-9a-fA-F][0-9a-fA-F-]{15,}$/;

/**
 * Distinguishes an opaque token from a long but structured name.
 *
 * Length alone is not enough: `challenge-schedule-boundaries` is a legitimate, bounded queue
 * name at 29 characters and was being collapsed to `__token__`, which silently merged every
 * queue's metrics into one series. A real token has a long unbroken alphanumeric run; a
 * hyphenated name does not.
 */
function looksLikeToken(value: string): boolean {
  if (value.length < 24 || !/^[A-Za-z0-9_-]+$/.test(value)) return false;
  const longestRun = Math.max(
    0,
    ...value.split(/[-_]/).map((segment) => segment.length),
  );
  return longestRun >= 16;
}

/**
 * Replaces a label value that would blow up cardinality or leak an identifier.
 *
 * §22.1: "Do not use user IDs, email addresses, codes, tokens, or arbitrary GraphQL variables
 * as metric labels." Enforcing that here means a careless call site degrades a metric's
 * granularity instead of creating a per-user time series or exporting an address.
 */
export function sanitizeLabelValue(value: string): string {
  if (EMAIL_PATTERN.test(value)) return "__redacted__";
  if (/^\d{4,}$/.test(value)) return "__numeric__";
  if (IDENTIFIER_PATTERN.test(value)) return "__id__";
  if (looksLikeToken(value)) return "__token__";
  if (value.length > MAX_LABEL_VALUE_LENGTH) return "__long__";
  return value;
}

function sanitizeLabels(
  labels?: Readonly<Record<string, string>>,
): Record<string, string> {
  if (!labels) return {};
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(labels)) {
    out[key] = sanitizeLabelValue(String(raw));
  }
  return out;
}

function seriesKey(labels: Record<string, string>): string {
  return Object.keys(labels)
    .sort()
    .map((k) => `${k}=${labels[k]}`)
    .join(",");
}

function renderLabels(labels: Record<string, string>, extra?: [string, string]): string {
  const merged = extra ? { ...labels, [extra[0]]: extra[1] } : labels;
  const keys = Object.keys(merged).sort();
  if (keys.length === 0) return "";
  const parts = keys.map(
    (k) =>
      `${k}="${String(merged[k]).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n")}"`,
  );
  return `{${parts.join(",")}}`;
}

interface HistogramSeries {
  readonly bucketCounts: number[];
  count: number;
  sum: number;
}

/**
 * Process-local Prometheus metrics without an external dependency.
 *
 * Each process exports its own series; a scrape collector aggregates across replicas. This
 * replaces an earlier implementation that emitted a `# TYPE` line per *series* rather than per
 * metric family — repeated `# TYPE` for one family is invalid exposition and some scrapers
 * reject the whole payload — and that stored histograms as bare count/sum, so no latency
 * quantile could ever be computed (§22.2).
 */
export class InMemoryMetrics implements Metrics {
  private readonly counters = new Map<string, Map<string, number>>();
  private readonly gauges = new Map<string, Map<string, number>>();
  private readonly histograms = new Map<string, Map<string, HistogramSeries>>();
  private readonly labelSets = new Map<string, Record<string, string>>();

  inc(name: string, labels?: Readonly<Record<string, string>>, by = 1): void {
    const family = this.family(this.counters, name);
    const key = this.registerSeries(name, family, labels);
    if (key === null) return;
    family.set(key, (family.get(key) ?? 0) + by);
  }

  setGauge(
    name: string,
    value: number,
    labels?: Readonly<Record<string, string>>,
  ): void {
    const family = this.family(this.gauges, name);
    const key = this.registerSeries(name, family, labels);
    if (key === null) return;
    family.set(key, value);
  }

  observe(name: string, value: number, labels?: Readonly<Record<string, string>>): void {
    const family = this.family(this.histograms, name);
    const key = this.registerSeries(name, family, labels);
    if (key === null) return;
    const buckets = BUCKETS_BY_METRIC[name] ?? DEFAULT_BUCKETS_MS;
    let series = family.get(key);
    if (!series) {
      series = { bucketCounts: new Array(buckets.length).fill(0), count: 0, sum: 0 };
      family.set(key, series);
    }
    series.count += 1;
    series.sum += value;
    for (let i = 0; i < buckets.length; i += 1) {
      if (value <= buckets[i]!) {
        series.bucketCounts[i] = (series.bucketCounts[i] ?? 0) + 1;
      }
    }
  }

  renderPrometheus(): string {
    const lines: string[] = [];

    for (const [name, family] of [...this.counters].sort(byName)) {
      lines.push(`# TYPE ${name} counter`);
      for (const [key, value] of [...family].sort(byKey)) {
        lines.push(`${name}${renderLabels(this.labelsFor(name, key))} ${value}`);
      }
    }

    for (const [name, family] of [...this.gauges].sort(byName)) {
      lines.push(`# TYPE ${name} gauge`);
      for (const [key, value] of [...family].sort(byKey)) {
        lines.push(`${name}${renderLabels(this.labelsFor(name, key))} ${value}`);
      }
    }

    for (const [name, family] of [...this.histograms].sort(byName)) {
      const buckets = BUCKETS_BY_METRIC[name] ?? DEFAULT_BUCKETS_MS;
      lines.push(`# TYPE ${name} histogram`);
      for (const [key, series] of [...family].sort(byKey)) {
        const labels = this.labelsFor(name, key);
        for (let i = 0; i < buckets.length; i += 1) {
          lines.push(
            `${name}_bucket${renderLabels(labels, ["le", String(buckets[i])])} ${series.bucketCounts[i] ?? 0}`,
          );
        }
        // Prometheus histograms are cumulative and require an explicit +Inf bucket equal to
        // the total observation count.
        lines.push(
          `${name}_bucket${renderLabels(labels, ["le", "+Inf"])} ${series.count}`,
        );
        lines.push(`${name}_sum${renderLabels(labels)} ${series.sum}`);
        lines.push(`${name}_count${renderLabels(labels)} ${series.count}`);
      }
    }

    return lines.length > 0 ? `${lines.join("\n")}\n` : "";
  }

  private family<T>(
    store: Map<string, Map<string, T>>,
    name: string,
  ): Map<string, T> {
    let family = store.get(name);
    if (!family) {
      family = new Map<string, T>();
      store.set(name, family);
    }
    return family;
  }

  /**
   * Resolves a series key, applying the cardinality cap. Returns null only if the metric is
   * unusable, which cannot currently happen — overflow collapses rather than drops.
   */
  private registerSeries(
    name: string,
    family: Map<string, unknown>,
    labels?: Readonly<Record<string, string>>,
  ): string | null {
    const sanitized = sanitizeLabels(labels);
    let key = seriesKey(sanitized);
    if (!family.has(key) && family.size >= MAX_SERIES_PER_METRIC) {
      key = "__overflow__=true";
      this.labelSets.set(`${name}|${key}`, { __overflow__: "true" });
      return key;
    }
    this.labelSets.set(`${name}|${key}`, sanitized);
    return key;
  }

  private labelsFor(name: string, key: string): Record<string, string> {
    return this.labelSets.get(`${name}|${key}`) ?? {};
  }
}

function byName<T>(a: [string, T], b: [string, T]): number {
  return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
}

function byKey<T>(a: [string, T], b: [string, T]): number {
  return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
}
