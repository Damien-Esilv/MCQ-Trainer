import type { Attempt, QuestionOutcome, Quiz } from '../models/quiz';

export interface QuestionWeakSpotStat {
  questionId: string;
  attemptsCount: number;
  missedCount: number;
  missRate: number;
  lastOutcome: QuestionOutcome | null;
}

/**
 * Agrège le taux d'échec historique de chaque question d'un QCM sur l'ensemble des tentatives.
 */
export function computeQuestionWeakSpots(
  quiz: Quiz,
  attempts: Attempt[]
): Map<string, QuestionWeakSpotStat> {
  const chronological = [...attempts].sort((a, b) => a.createdAt - b.createdAt);
  const stats = new Map<string, QuestionWeakSpotStat>();

  for (const q of quiz.questions) {
    stats.set(q.id, {
      questionId: q.id,
      attemptsCount: 0,
      missedCount: 0,
      missRate: 0,
      lastOutcome: null,
    });
  }

  for (const att of chronological) {
    for (const ev of att.evaluations) {
      const entry = stats.get(ev.questionId);
      if (!entry) continue;
      entry.attemptsCount += 1;
      if (ev.outcome !== 'correct') {
        entry.missedCount += 1;
      }
      entry.lastOutcome = ev.outcome;
      entry.missRate = Math.round((entry.missedCount / entry.attemptsCount) * 100);
    }
  }

  return stats;
}

/**
 * Retourne les IDs des questions ratées au moins une fois, triées par criticité (taux d'échec, puis récurrence).
 */
export function getRecurringWeakQuestionIds(
  quiz: Quiz,
  attempts: Attempt[],
  maxCount?: number
): string[] {
  const stats = computeQuestionWeakSpots(quiz, attempts);
  const weak = Array.from(stats.values())
    .filter((s) => s.missedCount > 0)
    .sort((a, b) => {
      const aLastMissed = a.lastOutcome !== null && a.lastOutcome !== 'correct' ? 1 : 0;
      const bLastMissed = b.lastOutcome !== null && b.lastOutcome !== 'correct' ? 1 : 0;
      if (bLastMissed !== aLastMissed) return bLastMissed - aLastMissed;
      if (b.missRate !== a.missRate) return b.missRate - a.missRate;
      return b.missedCount - a.missedCount;
    })
    .map((s) => s.questionId);

  return typeof maxCount === 'number' && maxCount > 0 ? weak.slice(0, maxCount) : weak;
}
