import type { Attempt } from '../models/quiz';

export type ChartGranularity = 'attempt' | 'day' | 'month' | 'year';

export interface ChartPointData {
  id: string;
  label: string;
  title: string;
  percentage: number;
  count: number;
  rawScore: number;
  maxScore: number;
  durationSeconds: number;
  questionCount: number;
  createdAt: number;
  attempt?: Attempt;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getBucketKey(timestamp: number, granularity: Exclude<ChartGranularity, 'attempt'>): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = pad2(d.getMonth() + 1);
  const day = pad2(d.getDate());
  if (granularity === 'day') return `${year}-${month}-${day}`;
  if (granularity === 'month') return `${year}-${month}`;
  return String(year);
}

function formatBucketLabel(key: string, granularity: Exclude<ChartGranularity, 'attempt'>): string {
  const parts = key.split('-');
  if (granularity === 'day' && parts.length === 3) {
    return `${parts[2]}/${parts[1]}`;
  }
  if (granularity === 'month' && parts.length === 2) {
    return `${parts[1]}/${parts[0].slice(-2)}`;
  }
  return key;
}

export function getDefaultChartGranularity(attemptCount: number): ChartGranularity {
  if (attemptCount > 24) return 'day';
  return 'attempt';
}

export function aggregateAttemptsByPeriod(
  attempts: Attempt[],
  granularity: ChartGranularity
): ChartPointData[] {
  const sorted = [...attempts].sort((a, b) => a.createdAt - b.createdAt);

  if (granularity === 'attempt') {
    return sorted.map((att, idx) => ({
      id: att.id,
      label: `#${idx + 1}`,
      title: att.quizTitle,
      percentage: Math.round(att.percentage),
      count: 1,
      rawScore: att.rawScore,
      maxScore: att.maxScore,
      durationSeconds: att.durationSeconds,
      questionCount: att.questionIds.length,
      createdAt: att.createdAt,
      attempt: att,
    }));
  }

  const buckets = new Map<string, Attempt[]>();
  for (const att of sorted) {
    const key = getBucketKey(att.createdAt, granularity);
    const list = buckets.get(key);
    if (list) list.push(att);
    else buckets.set(key, [att]);
  }

  const points: ChartPointData[] = [];
  for (const [key, list] of buckets.entries()) {
    const avgPct = Math.round(
      list.reduce((sum, item) => sum + item.percentage, 0) / list.length
    );
    const totalRaw = Number(list.reduce((sum, item) => sum + item.rawScore, 0).toFixed(2));
    const totalMax = Number(list.reduce((sum, item) => sum + item.maxScore, 0).toFixed(2));
    const totalDur = list.reduce((sum, item) => sum + item.durationSeconds, 0);
    const totalQs = list.reduce((sum, item) => sum + item.questionIds.length, 0);
    const lastAttempt = list[list.length - 1];

    points.push({
      id: `${granularity}-${key}`,
      label: formatBucketLabel(key, granularity),
      title: formatBucketLabel(key, granularity),
      percentage: avgPct,
      count: list.length,
      rawScore: totalRaw,
      maxScore: totalMax,
      durationSeconds: totalDur,
      questionCount: totalQs,
      createdAt: lastAttempt.createdAt,
      attempt: list.length === 1 ? lastAttempt : undefined,
    });
  }

  return points;
}
