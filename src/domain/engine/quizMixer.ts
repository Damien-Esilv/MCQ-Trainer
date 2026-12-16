import { DEFAULT_SESSION_SETTINGS } from '../../config/defaults.config';
import type { Question, Quiz } from '../models/quiz';
import { shuffleArray, type RandomFn } from './randomizer';

export type MixStrategy = 'all' | 'random' | 'proportional';

export function allocateProportionalCounts(sizes: number[], targetCount: number): number[] {
  const total = sizes.reduce((sum, s) => sum + Math.max(0, s), 0);
  if (total === 0 || targetCount <= 0) return sizes.map(() => 0);

  const clampedTarget = Math.min(targetCount, total);
  const exact = sizes.map((s) => (Math.max(0, s) / total) * clampedTarget);
  const counts = exact.map((val, idx) => Math.min(Math.max(0, sizes[idx]), Math.floor(val)));

  let assigned = counts.reduce((sum, c) => sum + c, 0);
  const remainders = exact
    .map((val, idx) => ({ idx, rem: val - counts[idx] }))
    .sort((a, b) => b.rem - a.rem);

  for (const item of remainders) {
    if (assigned >= clampedTarget) break;
    if (counts[item.idx] < sizes[item.idx]) {
      counts[item.idx] += 1;
      assigned += 1;
    }
  }

  return counts;
}

export function buildMixedQuiz(params: {
  id?: string;
  title: string;
  description: string;
  quizzes: Quiz[];
  strategy: MixStrategy;
  targetCount: number | null;
  folderId?: string | null;
  rng?: RandomFn;
}): Quiz {
  const {
    id,
    title,
    description,
    quizzes,
    strategy,
    targetCount,
    folderId = null,
    rng = Math.random,
  } = params;

  const pickedWithSource: Array<{ quiz: Quiz; question: Question }> = [];

  if (strategy === 'proportional' && targetCount && targetCount > 0) {
    const quotas = allocateProportionalCounts(
      quizzes.map((q) => q.questions.length),
      targetCount
    );
    quizzes.forEach((quiz, idx) => {
      const quota = quotas[idx];
      if (quota <= 0) return;
      const chosen = shuffleArray(quiz.questions, rng).slice(0, quota);
      for (const question of chosen) {
        pickedWithSource.push({ quiz, question });
      }
    });
  } else {
    for (const quiz of quizzes) {
      for (const question of quiz.questions) {
        pickedWithSource.push({ quiz, question });
      }
    }
    if (strategy === 'random') {
      const shuffled = shuffleArray(pickedWithSource, rng);
      const limit =
        targetCount && targetCount > 0
          ? Math.min(targetCount, shuffled.length)
          : shuffled.length;
      pickedWithSource.splice(0, pickedWithSource.length, ...shuffled.slice(0, limit));
    }
  }

  const mergedMediaMap: Record<string, string> = {};
  const questions: Question[] = pickedWithSource.map((item, idx) => {
    if (item.quiz.mediaMap) {
      Object.assign(mergedMediaMap, item.quiz.mediaMap);
    }
    return {
      ...item.question,
      id: `${item.quiz.id}__${item.question.id}__${idx + 1}`,
    };
  });

  const now = Date.now();
  return {
    id: id ?? `mix_session_${now}`,
    schemaVersion: '1.1',
    title: title.trim() || 'Mixed MCQ',
    description: description.trim(),
    folderId,
    defaultSettings: quizzes[0]?.defaultSettings ?? DEFAULT_SESSION_SETTINGS,
    mediaMap: Object.keys(mergedMediaMap).length > 0 ? mergedMediaMap : undefined,
    questions,
    createdAt: now,
    updatedAt: now,
  };
}
