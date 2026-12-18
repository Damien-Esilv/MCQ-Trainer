import { describe, expect, it } from 'vitest';
import {
  buildActivityHeatmap,
  computeAccuracyByQuestionType,
  computeAvgSecondsPerQuestion,
  computeScoreDelta,
  computeStudyStreak,
} from '../../src/domain/engine/studyInsights';
import { buildRemediationAiPrompt } from '../../src/domain/remediationPrompt';
import type { Attempt, Quiz } from '../../src/domain/models/quiz';

const DAY_MS = 24 * 60 * 60 * 1000;

function makeAttempt(overrides: Partial<Attempt>): Attempt {
  return {
    id: 'att_1',
    quizId: 'qcm_1',
    quizTitle: 'Demo',
    createdAt: Date.now(),
    durationSeconds: 60,
    correctionMode: 'training',
    rawScore: 1,
    maxScore: 2,
    percentage: 50,
    counts: { correct: 1, partial: 0, wrong: 1, unanswered: 0 },
    evaluations: [
      { questionId: 'q1', outcome: 'correct', earnedPoints: 1, maxPoints: 1, isCorrect: true },
      { questionId: 'q2', outcome: 'wrong', earnedPoints: 0, maxPoints: 1, isCorrect: false },
    ],
    questionIds: ['q1', 'q2'],
    answers: {},
    ...overrides,
  };
}

describe('studyInsights engine', () => {
  it('computes current streak, best streak, and heatmap levels', () => {
    const now = new Date(2026, 5, 15, 12, 0, 0).getTime();
    const attempts = [
      makeAttempt({ id: 'a1', createdAt: now - 10 * DAY_MS }),
      makeAttempt({ id: 'a2', createdAt: now - 9 * DAY_MS }),
      makeAttempt({ id: 'a3', createdAt: now - 8 * DAY_MS }),
      makeAttempt({ id: 'a4', createdAt: now - 1 * DAY_MS }),
      makeAttempt({ id: 'a5', createdAt: now }),
    ];

    const streak = computeStudyStreak(attempts, now);
    expect(streak.currentStreak).toBe(2);
    expect(streak.bestStreak).toBe(3);
    expect(streak.activeDaysCount).toBe(5);

    const heatmap = buildActivityHeatmap(attempts, 4, now);
    expect(heatmap).toHaveLength(28);
    expect(heatmap[heatmap.length - 1].count).toBe(2);
    expect(heatmap[heatmap.length - 1].level).toBe(1);
  });

  it('computes accuracy by question type, avg seconds/question, and score delta', () => {
    const quiz: Quiz = {
      id: 'qcm_1',
      schemaVersion: '1.1',
      title: 'Test',
      description: '',
      folderId: null,
      createdAt: 0,
      updatedAt: 0,
      questions: [
        {
          id: 'q1',
          type: 'single',
          points: 1,
          prompt: 'P1',
          options: [
            { id: 'a', text: 'A' },
            { id: 'b', text: 'B' },
          ],
          correctOptionIds: ['a'],
        },
        {
          id: 'q2',
          type: 'multiple',
          points: 1,
          prompt: 'P2',
          options: [
            { id: 'a', text: 'A' },
            { id: 'b', text: 'B' },
          ],
          correctOptionIds: ['a', 'b'],
        },
      ],
    };

    const older = makeAttempt({ id: 'old', createdAt: 1000, percentage: 50, durationSeconds: 40 });
    const latest = makeAttempt({ id: 'new', createdAt: 2000, percentage: 80, durationSeconds: 80 });

    const byType = computeAccuracyByQuestionType([quiz], [older, latest]);
    expect(byType.find((t) => t.type === 'single')?.accuracyPct).toBe(100);
    expect(byType.find((t) => t.type === 'multiple')?.accuracyPct).toBe(0);
    expect(computeAvgSecondsPerQuestion([older, latest])).toBe(30);
    expect(computeScoreDelta(latest, [older, latest])).toBe(30);
  });

  it('builds a remediation AI prompt from missed questions', () => {
    const prompt = buildRemediationAiPrompt('Algorithms', [
      {
        id: 'q1',
        type: 'single',
        points: 1,
        prompt: 'What is binary search complexity?',
        options: [
          { id: 'a', text: 'O(log n)' },
          { id: 'b', text: 'O(n)' },
        ],
        correctOptionIds: ['a'],
        explanation: 'Halves the search space each step.',
      },
    ]);
    expect(prompt).toContain('Algorithms');
    expect(prompt).toContain('What is binary search complexity?');
    expect(prompt).toContain('Halves the search space each step.');
  });
});
