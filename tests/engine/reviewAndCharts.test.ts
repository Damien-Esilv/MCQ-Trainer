import { describe, expect, it } from 'vitest';
import {
  aggregateAttemptsByPeriod,
  getDefaultChartGranularity,
} from '../../src/domain/engine/chartAggregation';
import { buildFolderWeakReviewQuiz } from '../../src/domain/engine/weakSpots';
import { formatErrorSheetMarkdown } from '../../src/domain/exportErrorSheet';
import type { Attempt, Quiz } from '../../src/domain/models/quiz';
import { DEFAULT_SESSION_SETTINGS } from '../../src/config/defaults.config';

const BASE_QUIZ: Quiz = {
  id: 'qcm_1',
  schemaVersion: '1.1',
  title: 'Probability Quiz',
  description: 'Desc',
  folderId: 'fld_1',
  defaultSettings: DEFAULT_SESSION_SETTINGS,
  questions: [
    {
      id: 'Q1',
      type: 'single',
      points: 1,
      prompt: 'Value of $1+1$?',
      options: [
        { id: 'a', text: '1' },
        { id: 'b', text: '2' },
      ],
      correctOptionIds: ['b'],
      explanation: 'Basic arithmetic.',
    },
    {
      id: 'Q2',
      type: 'single',
      points: 1,
      prompt: 'Value of $2+2$?',
      options: [
        { id: 'a', text: '4' },
        { id: 'b', text: '5' },
      ],
      correctOptionIds: ['a'],
    },
  ],
  createdAt: 1000,
  updatedAt: 1000,
};

function makeAttempt(id: string, createdAt: number, percentage: number, q1Wrong = false): Attempt {
  return {
    id,
    quizId: 'qcm_1',
    quizTitle: 'Probability Quiz',
    createdAt,
    durationSeconds: 30,
    correctionMode: 'training',
    rawScore: percentage / 50,
    maxScore: 2,
    percentage,
    questionIds: ['Q1', 'Q2'],
    answers: {},
    counts: { correct: q1Wrong ? 1 : 2, partial: 0, wrong: q1Wrong ? 1 : 0, unanswered: 0 },
    evaluations: [
      {
        questionId: 'Q1',
        outcome: q1Wrong ? 'wrong' : 'correct',
        isCorrect: !q1Wrong,
        earnedPoints: q1Wrong ? 0 : 1,
        maxPoints: 1,
      },
      {
        questionId: 'Q2',
        outcome: 'correct',
        isCorrect: true,
        earnedPoints: 1,
        maxPoints: 1,
      },
    ],
  };
}

describe('chartAggregation', () => {
  it('switches default granularity cleanly for larger histories and aggregates by day/month/year', () => {
    expect(getDefaultChartGranularity(10)).toBe('attempt');
    expect(getDefaultChartGranularity(30)).toBe('day');

    const day1 = new Date(2026, 11, 10, 9, 0).getTime();
    const day1Later = new Date(2026, 11, 10, 15, 0).getTime();
    const monthNext = new Date(2027, 0, 5, 10, 0).getTime();

    const attempts = [
      makeAttempt('a1', day1, 50),
      makeAttempt('a2', day1Later, 90),
      makeAttempt('a3', monthNext, 80),
    ];

    expect(aggregateAttemptsByPeriod(attempts, 'attempt')).toHaveLength(3);

    const byDay = aggregateAttemptsByPeriod(attempts, 'day');
    expect(byDay).toHaveLength(2);
    expect(byDay[0].percentage).toBe(70);
    expect(byDay[0].count).toBe(2);

    const byMonth = aggregateAttemptsByPeriod(attempts, 'month');
    expect(byMonth).toHaveLength(2);
    expect(byMonth[1].percentage).toBe(80);

    const byYear = aggregateAttemptsByPeriod(attempts, 'year');
    expect(byYear).toHaveLength(2);
    expect(byYear[0].label).toBe('2026');
    expect(byYear[1].label).toBe('2027');
  });
});

describe('folder weak-spot review & error sheet export', () => {
  it('builds a combined weak-question review quiz from folder quizzes', () => {
    const attempts = [makeAttempt('a1', 1000, 50, true)];
    const res = buildFolderWeakReviewQuiz(
      'fld_1',
      'Error Review — Maths',
      'Missed items',
      [BASE_QUIZ],
      attempts
    );
    expect(res).not.toBeNull();
    expect(res?.missedCount).toBe(1);
    expect(res?.reviewQuiz.id).toBe('folder_review_fld_1');
    expect(res?.reviewQuiz.questions).toHaveLength(1);
    expect(res?.reviewQuiz.questions[0].prompt).toBe('Value of $1+1$?');
  });

  it('formats missed questions into Markdown error revision sheet', () => {
    const attempt = makeAttempt('a1', 1000, 50, true);
    const md = formatErrorSheetMarkdown({
      quizTitle: BASE_QUIZ.title,
      createdAt: attempt.createdAt,
      questions: BASE_QUIZ.questions,
      answers: {
        Q1: { type: 'choice', selectedOptionIds: ['a'] },
        Q2: { type: 'choice', selectedOptionIds: ['a'] },
      },
      evaluations: attempt.evaluations,
      labels: {
        headingPrefix: 'Error Review Sheet',
        dateLabel: 'Date',
        yourAnswer: 'Your answer',
        expectedAnswer: 'Expected answer',
        notAnswered: 'No answer',
        emptySelection: 'None',
        explanation: 'Explanation',
        scoreLabel: 'Score',
      },
    });

    expect(md).toContain('# Error Review Sheet — Probability Quiz');
    expect(md).toContain('Value of $1+1$?');
    expect(md).toContain('**Your answer:** 1');
    expect(md).toContain('**Expected answer:** 2');
    expect(md).toContain('Basic arithmetic.');
    expect(md).not.toContain('Value of $2+2$?');
  });
});
