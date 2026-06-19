import { QUESTION_KEYS, type QuestionKey } from "./questions";

export interface QuestionStat {
  mean: number;
  stddev: number; // sample standard deviation (n-1); 0 when n < 2
  median: number;
  /** distribution[score-1] = count of that score (scores 1..7) */
  distribution: number[];
}

export type ScoreRow = Record<QuestionKey, number>;

export function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function sampleStddev(values: number[]): number {
  const n = values.length;
  if (n < 2) return 0;
  const m = mean(values);
  const variance = values.reduce((acc, v) => acc + (v - m) ** 2, 0) / (n - 1);
  return Math.sqrt(variance);
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function distribution(values: number[]): number[] {
  // index 0..6 -> scores 1..7
  const dist = new Array(7).fill(0);
  for (const v of values) {
    if (v >= 1 && v <= 7) dist[v - 1] += 1;
  }
  return dist;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Compute per-question statistics for a set of score rows.
 */
export function computeQuestionStats(
  rows: ScoreRow[],
): Record<QuestionKey, QuestionStat> {
  const result = {} as Record<QuestionKey, QuestionStat>;
  for (const key of QUESTION_KEYS) {
    const values = rows.map((r) => r[key]);
    result[key] = {
      mean: round2(mean(values)),
      stddev: round2(sampleStddev(values)),
      median: round2(median(values)),
      distribution: distribution(values),
    };
  }
  return result;
}

/**
 * Overall average across all questions and all rows.
 */
export function overallAverage(rows: ScoreRow[]): number {
  const all: number[] = [];
  for (const r of rows) {
    for (const key of QUESTION_KEYS) all.push(r[key]);
  }
  return round2(mean(all));
}
