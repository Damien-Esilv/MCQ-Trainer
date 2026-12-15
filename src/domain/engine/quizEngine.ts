import type {
  Attempt,
  Question,
  QuestionEvaluation,
  Quiz,
  SessionSettings,
  UserAnswer,
} from '../models/quiz';
import { prepareSessionQuestions, type RandomFn } from './randomizer';
import { evaluateQuestion, evaluateQuizSession, isAnswerProvided } from './scoringEngine';

export interface SessionState {
  quizId: string;
  quizTitle: string;
  totalQuizQuestions: number;
  settings: SessionSettings;
  questions: Question[];
  currentIndex: number;
  answers: Record<string, UserAnswer>;
  flaggedIds: Set<string>;
  revealedIds: Set<string>;
  startedAt: number;
  finishedAttempt: Attempt | null;
}

export function createSessionState(
  quiz: Quiz,
  settings: SessionSettings,
  options?: {
    onlyQuestionIds?: string[];
    rng?: RandomFn;
    now?: number;
  }
): SessionState {
  const sourceQuestions = options?.onlyQuestionIds
    ? quiz.questions.filter((q) => options.onlyQuestionIds?.includes(q.id))
    : quiz.questions;

  const questions = prepareSessionQuestions(
    sourceQuestions,
    {
      shuffleQuestions: settings.shuffleQuestions,
      shuffleOptions: settings.shuffleOptions,
      questionLimit: options?.onlyQuestionIds ? null : settings.questionLimit,
    },
    options?.rng
  );

  // Initialiser les questions ordering avec l'ordre initial mélangé afin que
  // l'utilisateur voie la liste prête à être manipulée (sans être marquée répondue avant interaction)
  return {
    quizId: quiz.id,
    quizTitle: quiz.title,
    totalQuizQuestions: quiz.questions.length,
    settings,
    questions,
    currentIndex: 0,
    answers: {},
    flaggedIds: new Set(),
    revealedIds: new Set(),
    startedAt: options?.now ?? Date.now(),
    finishedAttempt: null,
  };
}

export function setSessionAnswer(
  state: SessionState,
  questionId: string,
  answer: UserAnswer
): SessionState {
  if (state.finishedAttempt) return state;
  if (state.settings.correctionMode === 'training' && state.revealedIds.has(questionId)) {
    return state;
  }
  return {
    ...state,
    answers: {
      ...state.answers,
      [questionId]: answer,
    },
  };
}

export function toggleSessionFlag(state: SessionState, questionId: string): SessionState {
  const nextFlags = new Set(state.flaggedIds);
  if (nextFlags.has(questionId)) {
    nextFlags.delete(questionId);
  } else {
    nextFlags.add(questionId);
  }
  return {
    ...state,
    flaggedIds: nextFlags,
  };
}

export function goToQuestion(state: SessionState, index: number): SessionState {
  if (index < 0 || index >= state.questions.length) return state;
  return {
    ...state,
    currentIndex: index,
  };
}

export function revealCurrentQuestion(state: SessionState): SessionState {
  const current = state.questions[state.currentIndex];
  if (!current) return state;
  const nextRevealed = new Set(state.revealedIds);
  nextRevealed.add(current.id);

  // Pour les questions multiple sans sélection, marquer comme validation explicite à vide
  const nextAnswers = { ...state.answers };
  if (current.type === 'multiple' && !nextAnswers[current.id]) {
    nextAnswers[current.id] = {
      type: 'choice',
      selectedOptionIds: [],
      explicitEmpty: true,
    };
  }
  // Pour les questions ordering non touchées lors de la validation, valider l'ordre affiché
  if (current.type === 'ordering' && !nextAnswers[current.id]) {
    nextAnswers[current.id] = {
      type: 'ordering',
      orderedIds: current.items.map((i) => i.id),
    };
  }

  return {
    ...state,
    answers: nextAnswers,
    revealedIds: nextRevealed,
  };
}

export function getEvaluationForQuestion(
  state: SessionState,
  questionId: string
): QuestionEvaluation | null {
  const question = state.questions.find((q) => q.id === questionId);
  if (!question) return null;
  return evaluateQuestion(
    question,
    state.answers[questionId],
    state.settings.negativeMarking
  );
}

export function countUnanswered(state: SessionState): number {
  return state.questions.filter(
    (q) => !isAnswerProvided(q, state.answers[q.id])
  ).length;
}

export function submitSession(
  state: SessionState,
  attemptId: string,
  now: number = Date.now()
): SessionState {
  if (state.finishedAttempt) return state;

  const summary = evaluateQuizSession(
    state.questions,
    state.answers,
    state.settings.negativeMarking
  );

  const durationSeconds = Math.max(0, Math.round((now - state.startedAt) / 1000));

  const attempt: Attempt = {
    id: attemptId,
    quizId: state.quizId,
    quizTitle: state.quizTitle,
    createdAt: now,
    durationSeconds,
    correctionMode: state.settings.correctionMode,
    cardinalityMode: state.settings.cardinalityMode,
    rawScore: summary.rawScore,
    maxScore: summary.maxScore,
    percentage: summary.percentage,
    counts: summary.counts,
    evaluations: summary.evaluations,
    questionIds: state.questions.map((q) => q.id),
    totalQuizQuestions: state.totalQuizQuestions,
    flaggedQuestionIds: Array.from(state.flaggedIds),
    answers: state.answers,
  };

  return {
    ...state,
    finishedAttempt: attempt,
  };
}

export function getMissedQuestionIds(attempt: Attempt): string[] {
  return attempt.evaluations
    .filter((ev) => ev.outcome !== 'correct')
    .map((ev) => ev.questionId);
}

export function isFullAttempt(attempt: Attempt, quizQuestionCount: number): boolean {
  const expected = attempt.totalQuizQuestions ?? quizQuestionCount;
  if (expected <= 0) return true;
  return attempt.questionIds.length >= expected;
}

export function buildSessionStateFromAttempt(quiz: Quiz, attempt: Attempt): SessionState {
  const questionMap = new Map(quiz.questions.map((q) => [q.id, q]));
  const orderedQuestions = attempt.questionIds
    .map((id) => questionMap.get(id))
    .filter((q): q is Question => Boolean(q));
  const questions = orderedQuestions.length > 0 ? orderedQuestions : quiz.questions;

  return {
    quizId: quiz.id,
    quizTitle: attempt.quizTitle || quiz.title,
    totalQuizQuestions: attempt.totalQuizQuestions ?? quiz.questions.length,
    settings: {
      cardinalityMode: attempt.cardinalityMode ?? 'per-question',
      correctionMode: attempt.correctionMode,
      timerMode: 'none',
      globalTimerMinutes: 20,
      globalTimerAction: 'auto-submit',
      perQuestionTimerSeconds: 45,
      timerVisualAlerts: false,
      shuffleQuestions: false,
      questionLimit: null,
      shuffleOptions: false,
      negativeMarking: {
        enabled: false,
        correctPoints: 1,
        wrongPenalty: 0.5,
        unansweredPenalty: 0,
        multiChoiceStrategy: 'proportional',
        floorPerQuestionAtZero: true,
        floorTotalAtZero: true,
        ...quiz.defaultSettings?.negativeMarking,
      },
    },
    questions,
    currentIndex: 0,
    answers: attempt.answers ?? {},
    flaggedIds: new Set(attempt.flaggedQuestionIds ?? []),
    revealedIds: new Set(questions.map((q) => q.id)),
    startedAt: attempt.createdAt - attempt.durationSeconds * 1000,
    finishedAttempt: attempt,
  };
}
