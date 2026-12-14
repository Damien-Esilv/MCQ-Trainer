import { t } from '../../i18n';
import type {
  ClozeQuestion,
  MatchingQuestion,
  MatrixQuestion,
  MultipleQuestion,
  OrderingQuestion,
  Question,
  SingleQuestion,
  ValidationIssue,
} from '../models/quiz';

export interface QuestionLocationMeta {
  line?: number;
  keyPath?: string;
}

function makeIssue(
  meta: QuestionLocationMeta | undefined,
  id: string,
  reason: string
): ValidationIssue {
  if (meta?.line !== undefined) {
    return {
      line: meta.line,
      message: t('validation.mdInvalidQuestion', { line: meta.line, id, reason }),
    };
  }
  const path = meta?.keyPath ?? id;
  return {
    keyPath: path,
    message: t('validation.jsonInvalidQuestion', { path, reason }),
  };
}

export function validateQuestion(
  question: Question,
  meta?: QuestionLocationMeta
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const push = (reason: string) => issues.push(makeIssue(meta, question.id, reason));

  if (!question.prompt || question.prompt.trim().length === 0) {
    push(t('validation.reasons.emptyPrompt'));
  }

  if (typeof question.points !== 'number' || !Number.isFinite(question.points) || question.points <= 0) {
    push(t('validation.reasons.invalidPoints'));
  }

  switch (question.type) {
    case 'single':
      validateSingle(question, push);
      break;
    case 'multiple':
      validateMultiple(question, push);
      break;
    case 'matching':
      validateMatching(question, push);
      break;
    case 'ordering':
      validateOrdering(question, push);
      break;
    case 'matrix':
      validateMatrix(question, push);
      break;
    case 'cloze':
      validateCloze(question, push);
      break;
  }

  return issues;
}

function validateSingle(q: SingleQuestion, push: (reason: string) => void): void {
  if (!Array.isArray(q.options) || q.options.length < 2) {
    push(t('validation.reasons.missingOptions'));
    return;
  }
  if (!Array.isArray(q.correctOptionIds) || q.correctOptionIds.length !== 1) {
    push(
      t('validation.reasons.singleNeedsOneCorrect', {
        count: Array.isArray(q.correctOptionIds) ? q.correctOptionIds.length : 0,
      })
    );
    return;
  }
  const optionIds = new Set(q.options.map((o) => o.id));
  for (const cid of q.correctOptionIds) {
    if (!optionIds.has(cid)) {
      push(t('validation.reasons.unknownCorrectId', { id: cid }));
    }
  }
}

function validateMultiple(q: MultipleQuestion, push: (reason: string) => void): void {
  if (!Array.isArray(q.options) || q.options.length < 2) {
    push(t('validation.reasons.missingOptions'));
    return;
  }
  const optionIds = new Set(q.options.map((o) => o.id));
  for (const cid of q.correctOptionIds) {
    if (!optionIds.has(cid)) {
      push(t('validation.reasons.unknownCorrectId', { id: cid }));
    }
  }
}

function validateMatching(q: MatchingQuestion, push: (reason: string) => void): void {
  if (!Array.isArray(q.leftItems) || q.leftItems.length < 1) {
    push(t('validation.reasons.matchingMissingLeft'));
    return;
  }
  if (!Array.isArray(q.rightItems) || q.rightItems.length < 1) {
    push(t('validation.reasons.matchingMissingRight'));
    return;
  }
  const rightIds = new Set(q.rightItems.map((r) => r.id));
  for (const left of q.leftItems) {
    const targets = q.correctMatches[left.id] ?? [];
    if (q.matchingMode === 'one-to-one' && targets.length > 1) {
      push(t('validation.reasons.matchingOneToOne', { left: left.text }));
    }
    for (const targetId of targets) {
      if (!rightIds.has(targetId)) {
        push(t('validation.reasons.matchingUnknownTarget', { target: targetId, left: left.text }));
      }
    }
  }
}

function validateOrdering(q: OrderingQuestion, push: (reason: string) => void): void {
  if (!Array.isArray(q.items) || q.items.length < 2) {
    push(t('validation.reasons.orderingMissingItems'));
    return;
  }
  const itemIds = new Set(q.items.map((i) => i.id));
  const orderIds = new Set(q.correctOrder);
  if (
    q.correctOrder.length !== q.items.length ||
    orderIds.size !== itemIds.size ||
    ![...itemIds].every((id) => orderIds.has(id))
  ) {
    push(t('validation.reasons.orderingOrderMismatch'));
  }
}

function validateMatrix(q: MatrixQuestion, push: (reason: string) => void): void {
  if (!Array.isArray(q.columns) || q.columns.length < 2) {
    push(t('validation.reasons.matrixMissingColumns'));
    return;
  }
  if (!Array.isArray(q.rows) || q.rows.length < 1) {
    push(t('validation.reasons.matrixMissingRows'));
    return;
  }
  const colIds = new Set(q.columns.map((c) => c.id));
  for (const row of q.rows) {
    const answers = q.correctMatrix[row.id] ?? [];
    if (q.matrixMode === 'single-per-row' && answers.length !== 1) {
      push(t('validation.reasons.matrixSinglePerRow', { row: row.text }));
    }
    for (const colId of answers) {
      if (!colIds.has(colId)) {
        push(t('validation.reasons.matrixUnknownColumn', { col: colId, row: row.text }));
      }
    }
  }
}

function validateCloze(q: ClozeQuestion, push: (reason: string) => void): void {
  const placeholderMatches = [...q.prompt.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]);
  if (placeholderMatches.length === 0) {
    push(t('validation.reasons.clozeMissingBlanks'));
    return;
  }
  for (const blankId of placeholderMatches) {
    const def = q.blanks[blankId];
    if (!def) {
      push(t('validation.reasons.clozeMissingBlankDef', { id: blankId }));
      continue;
    }
    if (
      !Array.isArray(def.options) ||
      def.options.length < 2 ||
      !def.options.includes(def.correctOption)
    ) {
      push(t('validation.reasons.clozeInvalidOptions', { id: blankId }));
    }
  }
}

export function validateQuestionsList(
  questions: Question[],
  locations?: Array<QuestionLocationMeta | undefined>
): ValidationIssue[] {
  if (questions.length === 0) {
    return [{ message: t('validation.noQuestions') }];
  }
  const issues: ValidationIssue[] = [];
  questions.forEach((question, index) => {
    issues.push(...validateQuestion(question, locations?.[index]));
  });
  return issues;
}

export function canUseSingleCardinality(questions: Question[]): boolean {
  return questions.every((q) => {
    if (q.type === 'single') return true;
    if (q.type === 'multiple') return q.correctOptionIds.length === 1;
    return false;
  });
}
