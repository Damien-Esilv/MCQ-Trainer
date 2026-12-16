import { describe, expect, it } from 'vitest';
import { DEFAULT_SESSION_SETTINGS } from '../../src/config/defaults.config';
import { allocateProportionalCounts, buildMixedQuiz } from '../../src/domain/engine/quizMixer';
import type { Question, Quiz } from '../../src/domain/models/quiz';

function makeDummyQuiz(id: string, count: number): Quiz {
  const questions: Question[] = Array.from({ length: count }, (_, idx) => ({
    id: `q${idx + 1}`,
    type: 'single',
    points: 1,
    prompt: `Question ${idx + 1} from ${id}`,
    options: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    correctOptionIds: ['a'],
  }));
  return {
    id,
    schemaVersion: '1.1',
    title: `Quiz ${id}`,
    description: '',
    folderId: 'fld_1',
    defaultSettings: DEFAULT_SESSION_SETTINGS,
    questions,
    createdAt: 1,
    updatedAt: 1,
  };
}

describe('quizMixer', () => {
  it('allocates proportional Hamilton quotas summing exactly to targetCount', () => {
    const quotas = allocateProportionalCounts([10, 20, 30], 12);
    expect(quotas).toEqual([2, 4, 6]);

    const rounded = allocateProportionalCounts([10, 10, 10], 10);
    expect(rounded.reduce((a, b) => a + b, 0)).toBe(10);
    expect(Math.max(...rounded) - Math.min(...rounded)).toBeLessThanOrEqual(1);
  });

  it('supports mixing 1 quiz into a smaller subset as well as aggregating 7 quizzes', () => {
    const single = makeDummyQuiz('single', 10);
    const subQuiz = buildMixedQuiz({
      title: 'Subset',
      description: '4 of 10',
      quizzes: [single],
      strategy: 'random',
      targetCount: 4,
      rng: () => 0.42,
    });
    expect(subQuiz.questions).toHaveLength(4);
    expect(subQuiz.id).toMatch(/^mix_session_/);

    const sevenQuizzes = Array.from({ length: 7 }, (_, i) => makeDummyQuiz(`c${i + 1}`, 5));
    const allAggregated = buildMixedQuiz({
      id: 'qcm_saved',
      title: 'Full Exam',
      description: 'All 7',
      quizzes: sevenQuizzes,
      strategy: 'all',
      targetCount: null,
    });
    expect(allAggregated.id).toBe('qcm_saved');
    expect(allAggregated.questions).toHaveLength(35);

    const propExam = buildMixedQuiz({
      title: 'Proportional 7',
      description: '',
      quizzes: sevenQuizzes,
      strategy: 'proportional',
      targetCount: 14,
      rng: () => 0.15,
    });
    expect(propExam.questions).toHaveLength(14);
    const ids = new Set(propExam.questions.map((q) => q.id));
    expect(ids.size).toBe(14);
  });
});
