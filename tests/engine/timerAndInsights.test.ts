import { describe, expect, it } from 'vitest';
import { DEFAULT_SESSION_SETTINGS } from '../../src/config/defaults.config';
import {
  buildSessionStateFromAttempt,
  createSessionState,
  isFullAttempt,
  submitSession,
  toggleSessionFlag,
} from '../../src/domain/engine/quizEngine';
import { evaluateTimerVisualAlert } from '../../src/domain/engine/timerAlerts';
import {
  computeQuestionWeakSpots,
  getRecurringWeakQuestionIds,
} from '../../src/domain/engine/weakSpots';
import type { Attempt, Quiz } from '../../src/domain/models/quiz';
import { getScoreBadgeClass } from '../../src/ui/utils/scoreBadge';

const sampleQuiz: Quiz = {
  id: 'quiz-1',
  schemaVersion: '1.1',
  title: 'Algorithms',
  description: 'Sample quiz',
  folderId: null,
  questions: [
    {
      id: 'q1',
      type: 'single',
      points: 1,
      prompt: 'Q1?',
      options: [
        { id: 'a', text: 'Yes' },
        { id: 'b', text: 'No' },
      ],
      correctOptionIds: ['a'],
    },
    {
      id: 'q2',
      type: 'single',
      points: 1,
      prompt: 'Q2?',
      options: [
        { id: 'a', text: 'A' },
        { id: 'b', text: 'B' },
      ],
      correctOptionIds: ['b'],
    },
    {
      id: 'q3',
      type: 'single',
      points: 1,
      prompt: 'Q3?',
      options: [
        { id: 'a', text: 'X' },
        { id: 'b', text: 'Y' },
      ],
      correctOptionIds: ['a'],
    },
  ],
  createdAt: 1000,
  updatedAt: 1000,
};

describe('getScoreBadgeClass', () => {
  it('maps 4 percentage tiers cleanly', () => {
    expect(getScoreBadgeClass(100)).toBe('badge--success-strong');
    expect(getScoreBadgeClass(75)).toBe('badge--success-strong');
    expect(getScoreBadgeClass(74.9)).toBe('badge--score-mid');
    expect(getScoreBadgeClass(50)).toBe('badge--score-mid');
    expect(getScoreBadgeClass(49.9)).toBe('badge--warning');
    expect(getScoreBadgeClass(25)).toBe('badge--warning');
    expect(getScoreBadgeClass(24.9)).toBe('badge--error');
    expect(getScoreBadgeClass(0)).toBe('badge--error');
  });
});

describe('evaluateTimerVisualAlert', () => {
  it('returns none when disabled', () => {
    expect(evaluateTimerVisualAlert(10, 1200, false)).toEqual({
      phase: 'none',
      warningThresholdSeconds: 0,
      halfwayReached: false,
    });
  });

  it('uses adaptive final-stretch thresholds (capped at 5 min)', () => {
    const exam20m = evaluateTimerVisualAlert(300, 1200, true);
    expect(exam20m.warningThresholdSeconds).toBe(300);
    expect(exam20m.phase).toBe('warning');
    expect(exam20m.halfwayReached).toBe(true);

    const exam60m = evaluateTimerVisualAlert(350, 3600, true);
    expect(exam60m.warningThresholdSeconds).toBe(300);
    expect(exam60m.phase).toBe('none');
    expect(exam60m.halfwayReached).toBe(true);

    const perQ45s = evaluateTimerVisualAlert(11, 45, true);
    expect(perQ45s.warningThresholdSeconds).toBe(11);
    expect(perQ45s.phase).toBe('warning');
    expect(perQ45s.halfwayReached).toBe(true);

    const perQEarly = evaluateTimerVisualAlert(30, 45, true);
    expect(perQEarly.halfwayReached).toBe(false);
    expect(perQEarly.phase).toBe('none');
  });
});

describe('Attempt review reconstruction & full-vs-drill detection', () => {
  it('reconstructs SessionState from an attempt (including legacy records)', () => {
    const started = createSessionState(sampleQuiz, {
      ...DEFAULT_SESSION_SETTINGS,
      shuffleQuestions: false,
      shuffleOptions: false,
    });
    const flagged = toggleSessionFlag(started, 'q2');
    const submitted = submitSession(flagged, 'att-1', started.startedAt + 12000);
    expect(submitted.finishedAttempt).toBeTruthy();

    const att = submitted.finishedAttempt!;
    expect(att.flaggedQuestionIds).toEqual(['q2']);
    expect(isFullAttempt(att, sampleQuiz.questions.length)).toBe(true);

    const reviewState = buildSessionStateFromAttempt(sampleQuiz, att);
    expect(reviewState.questions.map((q) => q.id)).toEqual(['q1', 'q2', 'q3']);
    expect(reviewState.flaggedIds.has('q2')).toBe(true);
    expect(reviewState.revealedIds.size).toBe(3);

    const subsetAttempt: Attempt = {
      ...att,
      id: 'att-subset',
      questionIds: ['q2'],
      totalQuizQuestions: undefined,
      flaggedQuestionIds: undefined,
    };
    expect(isFullAttempt(subsetAttempt, sampleQuiz.questions.length)).toBe(false);
    const subsetReview = buildSessionStateFromAttempt(sampleQuiz, subsetAttempt);
    expect(subsetReview.questions.map((q) => q.id)).toEqual(['q2']);
  });
});

describe('Recurring weak spots analysis', () => {
  it('ranks missed questions across attempts by recency and miss rate', () => {
    const att1: Attempt = {
      id: 'a1',
      quizId: 'quiz-1',
      quizTitle: 'Algorithms',
      createdAt: 1000,
      durationSeconds: 30,
      correctionMode: 'exam',
      rawScore: 1,
      maxScore: 3,
      percentage: 33,
      counts: { correct: 1, partial: 0, wrong: 2, unanswered: 0 },
      evaluations: [
        { questionId: 'q1', outcome: 'correct', earnedPoints: 1, maxPoints: 1, isCorrect: true },
        { questionId: 'q2', outcome: 'wrong', earnedPoints: 0, maxPoints: 1, isCorrect: false },
        { questionId: 'q3', outcome: 'wrong', earnedPoints: 0, maxPoints: 1, isCorrect: false },
      ],
      questionIds: ['q1', 'q2', 'q3'],
      answers: {},
    };
    const att2: Attempt = {
      ...att1,
      id: 'a2',
      createdAt: 2000,
      evaluations: [
        { questionId: 'q1', outcome: 'correct', earnedPoints: 1, maxPoints: 1, isCorrect: true },
        { questionId: 'q2', outcome: 'wrong', earnedPoints: 0, maxPoints: 1, isCorrect: false },
        { questionId: 'q3', outcome: 'correct', earnedPoints: 1, maxPoints: 1, isCorrect: true },
      ],
    };

    const stats = computeQuestionWeakSpots(sampleQuiz, [att1, att2]);
    expect(stats.get('q2')?.missRate).toBe(100);
    expect(stats.get('q3')?.missRate).toBe(50);
    expect(stats.get('q1')?.missedCount).toBe(0);

    const weakIds = getRecurringWeakQuestionIds(sampleQuiz, [att1, att2]);
    expect(weakIds).toEqual(['q2', 'q3']);
  });
});
