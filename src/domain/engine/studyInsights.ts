import type { Attempt, QuestionType, Quiz } from '../models/quiz';

export interface StreakStats {
  currentStreak: number;
  bestStreak: number;
  activeDaysCount: number;
}

export interface HeatmapDay {
  dateKey: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface QuestionTypeAccuracy {
  type: QuestionType;
  total: number;
  correct: number;
  accuracyPct: number;
}

function toLocalDateKey(timestamp: number): string {
  const d = new Date(timestamp);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function startOfLocalDay(timestamp: number): number {
  const d = new Date(timestamp);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function computeStudyStreak(attempts: Attempt[], now = Date.now()): StreakStats {
  if (attempts.length === 0) {
    return { currentStreak: 0, bestStreak: 0, activeDaysCount: 0 };
  }

  const dayTimestamps = new Set<number>();
  for (const att of attempts) {
    dayTimestamps.add(startOfLocalDay(att.createdAt));
  }

  const sortedDays = Array.from(dayTimestamps).sort((a, b) => a - b);
  let bestStreak = 1;
  let running = 1;
  for (let i = 1; i < sortedDays.length; i += 1) {
    const diffDays = Math.round((sortedDays[i] - sortedDays[i - 1]) / DAY_MS);
    if (diffDays === 1) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else {
      running = 1;
    }
  }

  const today = startOfLocalDay(now);
  const yesterday = today - DAY_MS;
  let currentStreak = 0;
  let cursor = dayTimestamps.has(today) ? today : dayTimestamps.has(yesterday) ? yesterday : -1;

  while (cursor > 0 && dayTimestamps.has(cursor)) {
    currentStreak += 1;
    cursor -= DAY_MS;
  }

  return {
    currentStreak,
    bestStreak,
    activeDaysCount: dayTimestamps.size,
  };
}

export function buildActivityHeatmap(
  attempts: Attempt[],
  weeks = 12,
  now = Date.now()
): HeatmapDay[] {
  const countsByKey = new Map<string, number>();
  for (const att of attempts) {
    const key = toLocalDateKey(att.createdAt);
    countsByKey.set(key, (countsByKey.get(key) ?? 0) + att.evaluations.length);
  }

  const totalDays = Math.max(7, weeks * 7);
  const todayStart = startOfLocalDay(now);
  const days: HeatmapDay[] = [];

  for (let offset = totalDays - 1; offset >= 0; offset -= 1) {
    const ts = todayStart - offset * DAY_MS;
    const dateKey = toLocalDateKey(ts);
    const count = countsByKey.get(dateKey) ?? 0;
    const level: 0 | 1 | 2 | 3 | 4 =
      count === 0 ? 0 : count <= 5 ? 1 : count <= 15 ? 2 : count <= 30 ? 3 : 4;
    days.push({ dateKey, count, level });
  }

  return days;
}

export function computeAccuracyByQuestionType(
  quizzes: Quiz[],
  attempts: Attempt[]
): QuestionTypeAccuracy[] {
  const typeByQuestionKey = new Map<string, QuestionType>();
  for (const quiz of quizzes) {
    for (const q of quiz.questions) {
      typeByQuestionKey.set(`${quiz.id}::${q.id}`, q.type);
    }
  }

  const agg = new Map<QuestionType, { total: number; correct: number }>();
  for (const att of attempts) {
    for (const ev of att.evaluations) {
      const qType = typeByQuestionKey.get(`${att.quizId}::${ev.questionId}`);
      if (!qType) continue;
      const entry = agg.get(qType) ?? { total: 0, correct: 0 };
      entry.total += 1;
      if (ev.outcome === 'correct') entry.correct += 1;
      agg.set(qType, entry);
    }
  }

  return Array.from(agg.entries())
    .map(([type, { total, correct }]) => ({
      type,
      total,
      correct,
      accuracyPct: Math.round((correct / total) * 100),
    }))
    .sort((a, b) => a.accuracyPct - b.accuracyPct);
}

export function computeAvgSecondsPerQuestion(attempts: Attempt[]): number | null {
  let totalSeconds = 0;
  let totalQuestions = 0;
  for (const att of attempts) {
    const qCount = att.evaluations.length || att.questionIds.length;
    if (qCount <= 0) continue;
    totalSeconds += Math.max(0, att.durationSeconds);
    totalQuestions += qCount;
  }
  if (totalQuestions === 0) return null;
  return Math.round(totalSeconds / totalQuestions);
}

export function computeScoreDelta(
  currentAttempt: Attempt,
  historyAttempts: Attempt[]
): number | null {
  const previous = historyAttempts
    .filter((a) => a.id !== currentAttempt.id && a.createdAt < currentAttempt.createdAt)
    .sort((a, b) => b.createdAt - a.createdAt)[0];
  if (!previous) return null;
  return Math.round(currentAttempt.percentage) - Math.round(previous.percentage);
}
