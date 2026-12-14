import type {
  AttemptCounts,
  ClozeQuestion,
  MatchingQuestion,
  MatrixQuestion,
  MultipleQuestion,
  NegativeMarkingSettings,
  OrderingQuestion,
  Question,
  QuestionEvaluation,
  SingleQuestion,
  UserAnswer,
} from '../models/quiz';

function round2(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function isAnswerProvided(
  question: Question,
  answer: UserAnswer | undefined
): boolean {
  if (!answer) return false;
  switch (question.type) {
    case 'single':
      return answer.type === 'choice' && answer.selectedOptionIds.length > 0;
    case 'multiple':
      return (
        answer.type === 'choice' &&
        (answer.selectedOptionIds.length > 0 || answer.explicitEmpty === true)
      );
    case 'matching':
      return (
        answer.type === 'matching' &&
        Object.values(answer.matches).some((targets) => targets.length > 0)
      );
    case 'ordering':
      return answer.type === 'ordering' && answer.orderedIds.length > 0;
    case 'matrix':
      return (
        answer.type === 'matrix' &&
        Object.values(answer.selections).some((cols) => cols.length > 0)
      );
    case 'cloze':
      return (
        answer.type === 'cloze' &&
        Object.values(answer.values).some((val) => val.trim().length > 0)
      );
  }
}

export function evaluateQuestion(
  question: Question,
  answer: UserAnswer | undefined,
  settings: NegativeMarkingSettings
): QuestionEvaluation {
  const maxPoints = round2(question.points * settings.correctPoints);
  const wrongPenalty = settings.enabled ? Math.abs(settings.wrongPenalty) : 0;
  const unansweredPenalty = settings.enabled ? Math.abs(settings.unansweredPenalty) : 0;

  if (!isAnswerProvided(question, answer)) {
    const raw = -unansweredPenalty;
    const earned = settings.floorPerQuestionAtZero ? Math.max(0, raw) : raw;
    return {
      questionId: question.id,
      outcome: 'unanswered',
      earnedPoints: round2(earned),
      maxPoints,
      isCorrect: false,
    };
  }

  let outcome: QuestionEvaluation['outcome'] = 'wrong';
  let rawEarned = 0;

  switch (question.type) {
    case 'single': {
      const result = scoreSingle(question, answer as Extract<UserAnswer, { type: 'choice' }>, maxPoints, wrongPenalty);
      outcome = result.outcome;
      rawEarned = result.earned;
      break;
    }
    case 'multiple': {
      const result = scoreMultiple(question, answer as Extract<UserAnswer, { type: 'choice' }>, maxPoints, wrongPenalty, settings.multiChoiceStrategy);
      outcome = result.outcome;
      rawEarned = result.earned;
      break;
    }
    case 'matching': {
      const result = scoreMatching(question, answer as Extract<UserAnswer, { type: 'matching' }>, maxPoints, wrongPenalty, settings.multiChoiceStrategy);
      outcome = result.outcome;
      rawEarned = result.earned;
      break;
    }
    case 'ordering': {
      const result = scoreOrdering(question, answer as Extract<UserAnswer, { type: 'ordering' }>, maxPoints, wrongPenalty, settings.multiChoiceStrategy);
      outcome = result.outcome;
      rawEarned = result.earned;
      break;
    }
    case 'matrix': {
      const result = scoreMatrix(question, answer as Extract<UserAnswer, { type: 'matrix' }>, maxPoints, wrongPenalty, settings.multiChoiceStrategy);
      outcome = result.outcome;
      rawEarned = result.earned;
      break;
    }
    case 'cloze': {
      const result = scoreCloze(question, answer as Extract<UserAnswer, { type: 'cloze' }>, maxPoints, wrongPenalty, settings.multiChoiceStrategy);
      outcome = result.outcome;
      rawEarned = result.earned;
      break;
    }
  }

  const finalEarned = settings.floorPerQuestionAtZero ? Math.max(0, rawEarned) : rawEarned;
  return {
    questionId: question.id,
    outcome,
    earnedPoints: round2(finalEarned),
    maxPoints,
    isCorrect: outcome === 'correct',
  };
}

function scoreSingle(
  question: SingleQuestion,
  answer: Extract<UserAnswer, { type: 'choice' }>,
  maxPoints: number,
  wrongPenalty: number
): { outcome: QuestionEvaluation['outcome']; earned: number } {
  const selected = answer.selectedOptionIds[0];
  if (selected === question.correctOptionIds[0]) {
    return { outcome: 'correct', earned: maxPoints };
  }
  return { outcome: 'wrong', earned: -wrongPenalty };
}

function scoreMultiple(
  question: MultipleQuestion,
  answer: Extract<UserAnswer, { type: 'choice' }>,
  maxPoints: number,
  wrongPenalty: number,
  strategy: NegativeMarkingSettings['multiChoiceStrategy']
): { outcome: QuestionEvaluation['outcome']; earned: number } {
  const selected = [...new Set(answer.selectedOptionIds)];
  const expected = new Set(question.correctOptionIds);

  // Cas particulier : 0 bonne réponse attendue
  if (expected.size === 0) {
    if (selected.length === 0) {
      return { outcome: 'correct', earned: maxPoints };
    }
    if (strategy === 'all-or-nothing') {
      return { outcome: 'wrong', earned: -wrongPenalty };
    }
    return { outcome: 'wrong', earned: -(selected.length * wrongPenalty) };
  }

  let correctCount = 0;
  let wrongCount = 0;
  for (const id of selected) {
    if (expected.has(id)) correctCount += 1;
    else wrongCount += 1;
  }

  if (correctCount === expected.size && wrongCount === 0) {
    return { outcome: 'correct', earned: maxPoints };
  }

  if (strategy === 'all-or-nothing') {
    return { outcome: 'wrong', earned: -wrongPenalty };
  }

  const earned = (correctCount / expected.size) * maxPoints - wrongCount * wrongPenalty;
  const outcome: QuestionEvaluation['outcome'] =
    correctCount > 0 && earned > 0 ? 'partial' : 'wrong';
  return { outcome, earned };
}

function scorePairMap(
  expectedMap: Record<string, string[]>,
  actualMap: Record<string, string[]>,
  maxPoints: number,
  wrongPenalty: number,
  strategy: NegativeMarkingSettings['multiChoiceStrategy']
): { outcome: QuestionEvaluation['outcome']; earned: number } {
  let totalExpected = 0;
  let correctPairs = 0;
  let wrongPairs = 0;

  const allKeys = new Set([...Object.keys(expectedMap), ...Object.keys(actualMap)]);
  for (const key of allKeys) {
    const expSet = new Set(expectedMap[key] ?? []);
    const actSet = new Set(actualMap[key] ?? []);
    totalExpected += expSet.size;
    for (const val of actSet) {
      if (expSet.has(val)) correctPairs += 1;
      else wrongPairs += 1;
    }
  }

  if (totalExpected === 0) {
    if (wrongPairs === 0) return { outcome: 'correct', earned: maxPoints };
    return {
      outcome: 'wrong',
      earned: strategy === 'all-or-nothing' ? -wrongPenalty : -(wrongPairs * wrongPenalty),
    };
  }

  if (correctPairs === totalExpected && wrongPairs === 0) {
    return { outcome: 'correct', earned: maxPoints };
  }

  if (strategy === 'all-or-nothing') {
    return { outcome: 'wrong', earned: -wrongPenalty };
  }

  const earned = (correctPairs / totalExpected) * maxPoints - wrongPairs * wrongPenalty;
  const outcome: QuestionEvaluation['outcome'] =
    correctPairs > 0 && earned > 0 ? 'partial' : 'wrong';
  return { outcome, earned };
}

function scoreMatching(
  question: MatchingQuestion,
  answer: Extract<UserAnswer, { type: 'matching' }>,
  maxPoints: number,
  wrongPenalty: number,
  strategy: NegativeMarkingSettings['multiChoiceStrategy']
) {
  return scorePairMap(question.correctMatches, answer.matches, maxPoints, wrongPenalty, strategy);
}

function scoreMatrix(
  question: MatrixQuestion,
  answer: Extract<UserAnswer, { type: 'matrix' }>,
  maxPoints: number,
  wrongPenalty: number,
  strategy: NegativeMarkingSettings['multiChoiceStrategy']
) {
  return scorePairMap(question.correctMatrix, answer.selections, maxPoints, wrongPenalty, strategy);
}

function scoreOrdering(
  question: OrderingQuestion,
  answer: Extract<UserAnswer, { type: 'ordering' }>,
  maxPoints: number,
  wrongPenalty: number,
  strategy: NegativeMarkingSettings['multiChoiceStrategy']
): { outcome: QuestionEvaluation['outcome']; earned: number } {
  const total = question.correctOrder.length;
  let correctPositions = 0;
  for (let i = 0; i < total; i += 1) {
    if (answer.orderedIds[i] === question.correctOrder[i]) {
      correctPositions += 1;
    }
  }

  if (correctPositions === total) {
    return { outcome: 'correct', earned: maxPoints };
  }

  if (strategy === 'all-or-nothing') {
    return { outcome: 'wrong', earned: -wrongPenalty };
  }

  const wrongPositions = total - correctPositions;
  const earned = (correctPositions / total) * maxPoints - wrongPositions * wrongPenalty;
  const outcome: QuestionEvaluation['outcome'] =
    correctPositions > 0 && earned > 0 ? 'partial' : 'wrong';
  return { outcome, earned };
}

function scoreCloze(
  question: ClozeQuestion,
  answer: Extract<UserAnswer, { type: 'cloze' }>,
  maxPoints: number,
  wrongPenalty: number,
  strategy: NegativeMarkingSettings['multiChoiceStrategy']
): { outcome: QuestionEvaluation['outcome']; earned: number } {
  const blankIds = Object.keys(question.blanks);
  const total = blankIds.length;
  let correctCount = 0;
  let wrongCount = 0;

  for (const id of blankIds) {
    const val = answer.values[id] ?? '';
    if (val === question.blanks[id].correctOption) {
      correctCount += 1;
    } else if (val.trim().length > 0) {
      wrongCount += 1;
    }
  }

  if (correctCount === total && wrongCount === 0) {
    return { outcome: 'correct', earned: maxPoints };
  }

  if (strategy === 'all-or-nothing') {
    return { outcome: 'wrong', earned: -wrongPenalty };
  }

  const earned = (correctCount / total) * maxPoints - wrongCount * wrongPenalty;
  const outcome: QuestionEvaluation['outcome'] =
    correctCount > 0 && earned > 0 ? 'partial' : 'wrong';
  return { outcome, earned };
}

export interface QuizScoreSummary {
  evaluations: QuestionEvaluation[];
  rawScore: number;
  maxScore: number;
  percentage: number;
  counts: AttemptCounts;
}

export function evaluateQuizSession(
  questions: Question[],
  answers: Record<string, UserAnswer>,
  settings: NegativeMarkingSettings
): QuizScoreSummary {
  const evaluations = questions.map((q) => evaluateQuestion(q, answers[q.id], settings));

  const counts: AttemptCounts = {
    correct: 0,
    partial: 0,
    wrong: 0,
    unanswered: 0,
  };

  let rawSum = 0;
  let maxSum = 0;
  for (const ev of evaluations) {
    counts[ev.outcome] += 1;
    rawSum += ev.earnedPoints;
    maxSum += ev.maxPoints;
  }

  const rawScore = round2(settings.floorTotalAtZero ? Math.max(0, rawSum) : rawSum);
  const maxScore = round2(maxSum);
  const percentage =
    maxScore > 0 ? round2(Math.max(0, (rawScore / maxScore) * 100)) : 0;

  return {
    evaluations,
    rawScore,
    maxScore,
    percentage,
    counts,
  };
}
