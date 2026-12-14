import { describe, expect, it } from 'vitest';
import { generateAiPrompt } from '../../src/domain/promptGenerator';
import {
  canUseSingleCardinality,
  validateQuestion,
  validateQuestionsList,
} from '../../src/domain/validators/quizValidator';
import type {
  ClozeQuestion,
  MatchingQuestion,
  MatrixQuestion,
  MultipleQuestion,
  OrderingQuestion,
  SingleQuestion,
} from '../../src/domain/models/quiz';

describe('Quiz Validator & Prompt Generator', () => {
  it('validates single and multiple questions including edge cases', () => {
    const emptyPromptQ: SingleQuestion = {
      id: 'q1',
      type: 'single',
      points: 1,
      prompt: '   ',
      options: [{ id: 'a', text: 'A' }],
      correctOptionIds: ['missing'],
    };
    const issues = validateQuestion(emptyPromptQ, { line: 10 });
    expect(issues.some((i) => i.line === 10)).toBe(true);
    expect(issues.length).toBeGreaterThanOrEqual(2);

    const badPointsQ: MultipleQuestion = {
      id: 'q2',
      type: 'multiple',
      points: 0,
      prompt: 'Valid prompt',
      options: [
        { id: 'a', text: 'A' },
        { id: 'b', text: 'B' },
      ],
      correctOptionIds: ['unknown'],
    };
    const mIssues = validateQuestion(badPointsQ, { keyPath: 'questions[1]' });
    expect(mIssues).toHaveLength(2);
    expect(mIssues[0].keyPath).toBe('questions[1]');
  });

  it('validates matching, ordering, matrix, and cloze constraints', () => {
    const badMatch: MatchingQuestion = {
      id: 'm1',
      type: 'matching',
      matchingMode: 'one-to-one',
      points: 1,
      prompt: 'Match',
      leftItems: [{ id: 'l1', text: 'Left 1' }],
      rightItems: [
        { id: 'r1', text: 'R1' },
        { id: 'r2', text: 'R2' },
      ],
      correctMatches: { l1: ['r1', 'r2'] },
    };
    expect(validateQuestion(badMatch)).toHaveLength(1);

    const badOrder: OrderingQuestion = {
      id: 'o1',
      type: 'ordering',
      points: 1,
      prompt: 'Order',
      items: [
        { id: 'i1', text: '1' },
        { id: 'i2', text: '2' },
      ],
      correctOrder: ['i1', 'i3'],
    };
    expect(validateQuestion(badOrder)).toHaveLength(1);

    const badMatrix: MatrixQuestion = {
      id: 'mx1',
      type: 'matrix',
      matrixMode: 'single-per-row',
      points: 1,
      prompt: 'Matrix',
      columns: [
        { id: 'c1', text: 'Yes' },
        { id: 'c2', text: 'No' },
      ],
      rows: [{ id: 'r1', text: 'Row 1' }],
      correctMatrix: { r1: [] },
    };
    expect(validateQuestion(badMatrix)).toHaveLength(1);

    const badCloze: ClozeQuestion = {
      id: 'c1',
      type: 'cloze',
      points: 1,
      prompt: 'Fill {{1}} and {{2}}.',
      blanks: {
        '1': { options: ['OnlyOne'], correctOption: 'OnlyOne' },
      },
    };
    expect(validateQuestion(badCloze)).toHaveLength(2);
  });

  it('checks validateQuestionsList empty guard and canUseSingleCardinality', () => {
    expect(validateQuestionsList([])).toHaveLength(1);

    const singleQ: SingleQuestion = {
      id: 's1',
      type: 'single',
      points: 1,
      prompt: 'S1',
      options: [
        { id: 'a', text: 'A' },
        { id: 'b', text: 'B' },
      ],
      correctOptionIds: ['a'],
    };
    const oneCorrectMultiple: MultipleQuestion = {
      id: 'm1',
      type: 'multiple',
      points: 1,
      prompt: 'M1',
      options: [
        { id: 'a', text: 'A' },
        { id: 'b', text: 'B' },
      ],
      correctOptionIds: ['b'],
    };
    const twoCorrectMultiple: MultipleQuestion = {
      ...oneCorrectMultiple,
      id: 'm2',
      correctOptionIds: ['a', 'b'],
    };

    expect(canUseSingleCardinality([singleQ, oneCorrectMultiple])).toBe(true);
    expect(canUseSingleCardinality([singleQ, twoCorrectMultiple])).toBe(false);
  });

  it('generates English AI prompts for both Markdown and JSON formats regardless of UI locale', () => {
    const mdFr = generateAiPrompt('markdown', 'fr');
    const mdEn = generateAiPrompt('markdown', 'en');
    expect(mdFr).toContain('````markdown');
    expect(mdFr).toContain('[matching:multiple]');
    expect(mdEn).toBe(mdFr);

    const jsonPrompt = generateAiPrompt('json', 'fr');
    expect(jsonPrompt).toContain('```json');
    expect(jsonPrompt).toContain('"schemaVersion": "1.1"');
  });
});
