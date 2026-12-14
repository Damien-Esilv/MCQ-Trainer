import { describe, expect, it } from 'vitest';
import {
  evaluateQuestion,
  evaluateQuizSession,
} from '../../src/domain/engine/scoringEngine';
import {
  shuffleOptionsWithPins,
  shuffleOrderingItems,
  prepareSessionQuestions,
} from '../../src/domain/engine/randomizer';
import {
  createSessionState,
  getMissedQuestionIds,
  revealCurrentQuestion,
  setSessionAnswer,
  submitSession,
  toggleSessionFlag,
} from '../../src/domain/engine/quizEngine';
import type {
  ClozeQuestion,
  MatchingQuestion,
  MatrixQuestion,
  MultipleQuestion,
  NegativeMarkingSettings,
  OrderingQuestion,
  Quiz,
  SessionSettings,
  SingleQuestion,
} from '../../src/domain/models/quiz';
import { DEFAULT_SESSION_SETTINGS } from '../../src/config/defaults.config';

const baseNegative: NegativeMarkingSettings = {
  enabled: true,
  correctPoints: 1,
  wrongPenalty: 0.5,
  unansweredPenalty: 0,
  multiChoiceStrategy: 'proportional',
  floorPerQuestionAtZero: false,
  floorTotalAtZero: false,
};

describe('Scoring Engine', () => {
  const qSingle: SingleQuestion = {
    id: 's1',
    type: 'single',
    points: 1,
    prompt: 'Single?',
    options: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    correctOptionIds: ['b'],
  };

  const qMultiple: MultipleQuestion = {
    id: 'm1',
    type: 'multiple',
    points: 2,
    prompt: 'Multiple?',
    options: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
      { id: 'c', text: 'C' },
    ],
    correctOptionIds: ['a', 'c'],
  };

  const qZeroAnswer: MultipleQuestion = {
    id: 'z1',
    type: 'multiple',
    points: 1,
    prompt: 'Zero expected?',
    options: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    correctOptionIds: [],
  };

  it('scores single choice with positive, negative, and unanswered penalties', () => {
    expect(
      evaluateQuestion(qSingle, { type: 'choice', selectedOptionIds: ['b'] }, baseNegative)
    ).toMatchObject({ outcome: 'correct', earnedPoints: 1, maxPoints: 1 });

    expect(
      evaluateQuestion(qSingle, { type: 'choice', selectedOptionIds: ['a'] }, baseNegative)
    ).toMatchObject({ outcome: 'wrong', earnedPoints: -0.5 });

    const floored = { ...baseNegative, floorPerQuestionAtZero: true };
    expect(
      evaluateQuestion(qSingle, { type: 'choice', selectedOptionIds: ['a'] }, floored)
    ).toMatchObject({ outcome: 'wrong', earnedPoints: 0 });

    const withUnansweredPen = { ...baseNegative, unansweredPenalty: 0.25 };
    expect(
      evaluateQuestion(qSingle, undefined, withUnansweredPen)
    ).toMatchObject({ outcome: 'unanswered', earnedPoints: -0.25 });
  });

  it('scores multiple choice in proportional vs all-or-nothing mode', () => {
    // 1 bonne réponse sur 2 + 0 fausse => +1 sur 2 pts (partial)
    expect(
      evaluateQuestion(
        qMultiple,
        { type: 'choice', selectedOptionIds: ['a'] },
        baseNegative
      )
    ).toMatchObject({ outcome: 'partial', earnedPoints: 1, maxPoints: 2 });

    // 1 bonne + 1 fausse => (1/2)*2 - 0.5 = 0.5 (partial)
    expect(
      evaluateQuestion(
        qMultiple,
        { type: 'choice', selectedOptionIds: ['a', 'b'] },
        baseNegative
      )
    ).toMatchObject({ outcome: 'partial', earnedPoints: 0.5 });

    // All-or-nothing : 1 seule bonne réponse -> -0.5
    const allOrNothing: NegativeMarkingSettings = {
      ...baseNegative,
      multiChoiceStrategy: 'all-or-nothing',
    };
    expect(
      evaluateQuestion(
        qMultiple,
        { type: 'choice', selectedOptionIds: ['a'] },
        allOrNothing
      )
    ).toMatchObject({ outcome: 'wrong', earnedPoints: -0.5 });
  });

  it('handles 0-answer multiple choice questions accurately', () => {
    expect(
      evaluateQuestion(
        qZeroAnswer,
        { type: 'choice', selectedOptionIds: [], explicitEmpty: true },
        baseNegative
      )
    ).toMatchObject({ outcome: 'correct', earnedPoints: 1 });

    expect(
      evaluateQuestion(
        qZeroAnswer,
        { type: 'choice', selectedOptionIds: ['a'] },
        baseNegative
      )
    ).toMatchObject({ outcome: 'wrong', earnedPoints: -0.5 });

    // Non touchée (explicitEmpty absent) = unanswered
    expect(
      evaluateQuestion(qZeroAnswer, undefined, baseNegative)
    ).toMatchObject({ outcome: 'unanswered', earnedPoints: 0 });
  });

  it('scores matching, ordering, matrix, and cloze proportionally and floors total at 0 when configured', () => {
    const qMatch: MatchingQuestion = {
      id: 'match1',
      type: 'matching',
      matchingMode: 'one-to-many',
      points: 2,
      prompt: 'Match',
      leftItems: [
        { id: 'l1', text: 'L1' },
        { id: 'l2', text: 'L2' },
      ],
      rightItems: [
        { id: 'r1', text: 'R1' },
        { id: 'r2', text: 'R2' },
      ],
      correctMatches: { l1: ['r1'], l2: ['r2'] },
    };

    expect(
      evaluateQuestion(
        qMatch,
        { type: 'matching', matches: { l1: ['r1'], l2: [] } },
        baseNegative
      )
    ).toMatchObject({ outcome: 'partial', earnedPoints: 1 });

    const qOrder: OrderingQuestion = {
      id: 'ord1',
      type: 'ordering',
      points: 2,
      prompt: 'Order',
      items: [
        { id: '1', text: '1' },
        { id: '2', text: '2' },
        { id: '3', text: '3' },
        { id: '4', text: '4' },
      ],
      correctOrder: ['1', '2', '3', '4'],
    };

    // 2 bonnes positions, 2 mauvaises => (2/4)*2 - 2*0.5 = 0
    expect(
      evaluateQuestion(
        qOrder,
        { type: 'ordering', orderedIds: ['1', '2', '4', '3'] },
        baseNegative
      )
    ).toMatchObject({ outcome: 'wrong', earnedPoints: 0 });

    const qMatrix: MatrixQuestion = {
      id: 'mat1',
      type: 'matrix',
      matrixMode: 'single-per-row',
      points: 2,
      prompt: 'Matrix',
      columns: [
        { id: 'c1', text: 'T' },
        { id: 'c2', text: 'F' },
      ],
      rows: [
        { id: 'r1', text: 'R1' },
        { id: 'r2', text: 'R2' },
      ],
      correctMatrix: { r1: ['c1'], r2: ['c2'] },
    };
    expect(
      evaluateQuestion(
        qMatrix,
        { type: 'matrix', selections: { r1: ['c1'], r2: ['c2'] } },
        baseNegative
      )
    ).toMatchObject({ outcome: 'correct', earnedPoints: 2 });

    const qCloze: ClozeQuestion = {
      id: 'clz1',
      type: 'cloze',
      points: 2,
      prompt: '{{1}} {{2}}',
      blanks: {
        '1': { options: ['A', 'B'], correctOption: 'A' },
        '2': { options: ['C', 'D'], correctOption: 'C' },
      },
    };
    expect(
      evaluateQuestion(
        qCloze,
        { type: 'cloze', values: { '1': 'A', '2': 'D' } },
        baseNegative
      )
    ).toMatchObject({ outcome: 'partial', earnedPoints: 0.5 });

    // Total floor at zero
    const summary = evaluateQuizSession(
      [qSingle],
      { s1: { type: 'choice', selectedOptionIds: ['a'] } },
      { ...baseNegative, floorTotalAtZero: true }
    );
    expect(summary.rawScore).toBe(0);
  });
});

describe('Randomizer', () => {
  it('keeps pinToBottom options at the bottom regardless of RNG', () => {
    const options = [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
      { id: 'pin1', text: 'None of these', pinToBottom: true },
      { id: 'c', text: 'C' },
    ];
    for (let s = 0; s < 10; s += 1) {
      const shuffled = shuffleOptionsWithPins(options, () => (s % 5) / 5);
      expect(shuffled[shuffled.length - 1].id).toBe('pin1');
      expect(shuffled).toHaveLength(4);
    }
  });

  it('guarantees ordering items initial shuffle differs from correctOrder', () => {
    const items = [
      { id: 'i1', text: '1' },
      { id: 'i2', text: '2' },
      { id: 'i3', text: '3' },
    ];
    // RNG qui produirait exactement l'ordre identique si non protégé
    const biasedRng = () => 0.999;
    const shuffled = shuffleOrderingItems(items, ['i1', 'i2', 'i3'], biasedRng);
    expect(shuffled.map((i) => i.id)).not.toEqual(['i1', 'i2', 'i3']);
  });

  it('limits question subset when questionLimit is specified', () => {
    const questions: SingleQuestion[] = ['q1', 'q2', 'q3', 'q4'].map((id) => ({
      id,
      type: 'single',
      points: 1,
      prompt: id,
      options: [
        { id: 'a', text: 'A' },
        { id: 'b', text: 'B' },
      ],
      correctOptionIds: ['a'],
    }));
    const prepared = prepareSessionQuestions(questions, {
      shuffleQuestions: true,
      shuffleOptions: false,
      questionLimit: 2,
    });
    expect(prepared).toHaveLength(2);
  });
});

describe('Quiz Engine Session Lifecycle', () => {
  const quiz: Quiz = {
    id: 'quiz-1',
    schemaVersion: '1.1',
    title: 'Demo',
    description: '',
    folderId: null,
    createdAt: 1,
    updatedAt: 1,
    questions: [
      {
        id: 'q1',
        type: 'single',
        points: 1,
        prompt: 'Q1',
        options: [
          { id: 'a', text: 'A' },
          { id: 'b', text: 'B' },
        ],
        correctOptionIds: ['a'],
      },
      {
        id: 'q2',
        type: 'single',
        points: 1,
        prompt: 'Q2',
        options: [
          { id: 'a', text: 'A' },
          { id: 'b', text: 'B' },
        ],
        correctOptionIds: ['b'],
      },
    ],
  };

  it('tracks answers, flags, reveals, submission, and missed questions retry list', () => {
    const settings: SessionSettings = {
      ...DEFAULT_SESSION_SETTINGS,
      shuffleQuestions: false,
      shuffleOptions: false,
    };
    let state = createSessionState(quiz, settings, { now: 1000 });
    state = toggleSessionFlag(state, 'q1');
    expect(state.flaggedIds.has('q1')).toBe(true);

    state = setSessionAnswer(state, 'q1', { type: 'choice', selectedOptionIds: ['a'] });
    state = revealCurrentQuestion(state);
    // Verrouillé en mode entraînement une fois révélé
    const lockedAttempt = setSessionAnswer(state, 'q1', {
      type: 'choice',
      selectedOptionIds: ['b'],
    });
    expect(lockedAttempt.answers['q1']).toEqual({
      type: 'choice',
      selectedOptionIds: ['a'],
    });

    // q2 reste non répondue
    state = submitSession(state, 'att-1', 16000);
    expect(state.finishedAttempt).not.toBeNull();
    expect(state.finishedAttempt?.rawScore).toBe(1);
    expect(state.finishedAttempt?.maxScore).toBe(2);
    expect(state.finishedAttempt?.durationSeconds).toBe(15);
    expect(getMissedQuestionIds(state.finishedAttempt!)).toEqual(['q2']);
  });
});
