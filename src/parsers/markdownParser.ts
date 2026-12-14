import { t } from '../i18n';
import type {
  ClozeQuestion,
  LabeledItem,
  MatchingQuestion,
  MatrixQuestion,
  MultipleQuestion,
  OrderingQuestion,
  ParseResult,
  Question,
  QuestionOption,
  SingleQuestion,
  ValidationIssue,
} from '../domain/models/quiz';
import { validateQuestion } from '../domain/validators/quizValidator';
import {
  extractClozeBlanks,
  isFenceToggle,
  parseFrontmatter,
  parseTags,
  stripPinTag,
  unwrapOuterCodeFence,
} from './markdownHelpers';

interface RawQuestionBlock {
  id: string;
  headingLine: number;
  tags: string[];
  lines: Array<{ text: string; lineNo: number }>;
}

export function parseMarkdownQuiz(input: string): ParseResult {
  const normalized = unwrapOuterCodeFence(input.replace(/\r\n/g, '\n'));
  if (!normalized.trim()) {
    return { errors: [{ message: t('validation.emptyInput') }] };
  }

  const allLines = normalized.split('\n');
  const { title: fmTitle, description: fmDesc, startIndex } = parseFrontmatter(allLines);
  let title = fmTitle ?? '';
  const description = fmDesc ?? '';

  const errors: ValidationIssue[] = [];
  const blocks: RawQuestionBlock[] = [];
  let currentBlock: RawQuestionBlock | null = null;
  let inFence = false;

  for (let i = startIndex; i < allLines.length; i += 1) {
    const line = allLines[i];
    const lineNo = i + 1;

    if (isFenceToggle(line)) {
      inFence = !inFence;
      if (currentBlock) {
        currentBlock.lines.push({ text: line, lineNo });
      }
      continue;
    }

    if (!inFence) {
      const h1Match = line.match(/^#\s+(.+)$/);
      if (h1Match && !currentBlock && !title) {
        title = h1Match[1].trim();
        continue;
      }

      const h2Match = line.match(/^##\s+(.+)$/);
      if (h2Match) {
        if (currentBlock) blocks.push(currentBlock);
        currentBlock = {
          id: h2Match[1].trim(),
          headingLine: lineNo,
          tags: [],
          lines: [],
        };
        continue;
      }
    }

    if (!currentBlock) {
      if (line.trim().length > 0) {
        errors.push({
          line: lineNo,
          message: t('validation.mdMissingHeading', { line: lineNo }),
        });
        break;
      }
      continue;
    }

    currentBlock.lines.push({ text: line, lineNo });
  }

  if (currentBlock) {
    blocks.push(currentBlock);
  }

  if (errors.length > 0) {
    return { errors };
  }

  if (blocks.length === 0) {
    return { errors: [{ message: t('validation.noQuestions') }] };
  }

  const questions: Question[] = [];

  blocks.forEach((block, blockIdx) => {
    const parsedHeading = parseTags(block.id, block.headingLine, errors);
    const qId = parsedHeading.id || `Q${blockIdx + 1}`;

    // Séparer prompt, explication et lignes spécialisées
    const promptLines: string[] = [];
    const explanationLines: string[] = [];
    let collectingExplanation = false;
    let blockInFence = false;

    const radioOptions: Array<{ id: string; text: string; correct: boolean; pinToBottom?: boolean }> = [];
    const checkOptions: Array<{ id: string; text: string; correct: boolean; pinToBottom?: boolean }> = [];
    const orderingItems: LabeledItem[] = [];
    const matchingPairs: Array<{ left: string; rights: string[] }> = [];
    const matchingDistractors: string[] = [];
    let matrixColumns: string[] = [];
    const matrixRows: Array<{ text: string; selectedCols: string[] }> = [];

    for (const entry of block.lines) {
      const rawLine = entry.text;
      if (isFenceToggle(rawLine)) {
        blockInFence = !blockInFence;
        if (collectingExplanation) {
          explanationLines.push(rawLine);
        } else {
          promptLines.push(rawLine);
        }
        continue;
      }

      if (blockInFence) {
        if (collectingExplanation) {
          explanationLines.push(rawLine);
        } else {
          promptLines.push(rawLine);
        }
        continue;
      }

      const expStart = rawLine.match(/^>\s*(?:Explication|Explanation)\s*:\s*(.*)$/i);
      if (expStart) {
        collectingExplanation = true;
        if (expStart[1].trim().length > 0) {
          explanationLines.push(expStart[1].trim());
        }
        continue;
      }

      if (collectingExplanation) {
        if (rawLine.startsWith('>')) {
          explanationLines.push(rawLine.replace(/^>\s?/, ''));
          continue;
        }
        if (rawLine.trim() === '') {
          collectingExplanation = false;
          continue;
        }
      }

      // Matching
      if (parsedHeading.kind === 'matching-single' || parsedHeading.kind === 'matching-multiple') {
        const pairMatch = rawLine.match(/^[-*]\s+(.+?)\s*=>\s*(.+)$/);
        if (pairMatch) {
          const left = pairMatch[1].trim();
          const rights = pairMatch[2]
            .split(';')
            .map((r) => r.trim())
            .filter((r) => r.length > 0);
          matchingPairs.push({ left, rights });
          continue;
        }
        const distMatch = rawLine.match(/^\+\s+(.+)$/);
        if (distMatch) {
          const content = distMatch[1];
          const arrowParts = content.split('=>');
          const target = (arrowParts.length > 1 ? arrowParts[1] : arrowParts[0]).trim();
          if (target.length > 0) matchingDistractors.push(target);
          continue;
        }
      }

      // Ordering
      if (parsedHeading.kind === 'ordering') {
        const ordMatch = rawLine.match(/^\d+\.\s+(.+)$/);
        if (ordMatch) {
          orderingItems.push({
            id: `i${orderingItems.length + 1}`,
            text: ordMatch[1].trim(),
          });
          continue;
        }
      }

      // Matrix
      if (parsedHeading.kind === 'matrix-single' || parsedHeading.kind === 'matrix-multiple') {
        const colHeader = rawLine.match(/^\|\s*(?:Colonnes|Columns)\s*:\s*(.+?)\|?\s*$/i);
        if (colHeader) {
          matrixColumns = colHeader[1]
            .split('|')
            .map((c) => c.trim())
            .filter((c) => c.length > 0);
          continue;
        }
        const rowMatch = rawLine.match(/^[-*]\s+(.+?)\s*=>\s*(.+)$/);
        if (rowMatch) {
          const selectedCols = rowMatch[2]
            .split(';')
            .map((c) => c.trim())
            .filter((c) => c.length > 0);
          matrixRows.push({
            text: rowMatch[1].trim(),
            selectedCols,
          });
          continue;
        }
      }

      // Radio / Checkbox (single / multiple)
      if (!parsedHeading.kind || parsedHeading.kind === 'single' || parsedHeading.kind === 'multiple') {
        const radioMatch = rawLine.match(/^[-*]\s+\(([ xX])\)\s+(.+)$/);
        if (radioMatch) {
          const { text, pinToBottom } = stripPinTag(radioMatch[2]);
          radioOptions.push({
            id: `o${radioOptions.length + 1}`,
            text,
            correct: radioMatch[1].toLowerCase() === 'x',
            pinToBottom,
          });
          continue;
        }

        const checkMatch = rawLine.match(/^[-*]\s+\[([ xX])\]\s+(.+)$/);
        if (checkMatch) {
          const { text, pinToBottom } = stripPinTag(checkMatch[2]);
          checkOptions.push({
            id: `o${checkOptions.length + 1}`,
            text,
            correct: checkMatch[1].toLowerCase() === 'x',
            pinToBottom,
          });
          continue;
        }
      }

      promptLines.push(rawLine);
    }

    const promptText = promptLines.join('\n').trim();
    const explanationText = explanationLines.join('\n').trim() || undefined;

    let question: Question;

    if (parsedHeading.kind === 'matching-single' || parsedHeading.kind === 'matching-multiple') {
      const rightMap = new Map<string, string>();
      const rightItems: LabeledItem[] = [];
      const ensureRight = (label: string): string => {
        const existing = rightMap.get(label);
        if (existing) return existing;
        const id = `r${rightItems.length + 1}`;
        rightMap.set(label, id);
        rightItems.push({ id, text: label });
        return id;
      };

      const leftItems: LabeledItem[] = [];
      const correctMatches: Record<string, string[]> = {};

      matchingPairs.forEach((pair, idx) => {
        const lId = `l${idx + 1}`;
        leftItems.push({ id: lId, text: pair.left });
        correctMatches[lId] = pair.rights.map((r) => ensureRight(r));
      });
      for (const dist of matchingDistractors) {
        ensureRight(dist);
      }

      const mq: MatchingQuestion = {
        id: qId,
        type: 'matching',
        matchingMode: parsedHeading.kind === 'matching-single' ? 'one-to-one' : 'one-to-many',
        points: parsedHeading.points,
        prompt: promptText,
        leftItems,
        rightItems,
        correctMatches,
        explanation: explanationText,
      };
      question = mq;
    } else if (parsedHeading.kind === 'ordering') {
      const oq: OrderingQuestion = {
        id: qId,
        type: 'ordering',
        points: parsedHeading.points,
        prompt: promptText,
        items: orderingItems,
        correctOrder: orderingItems.map((i) => i.id),
        explanation: explanationText,
      };
      question = oq;
    } else if (parsedHeading.kind === 'matrix-single' || parsedHeading.kind === 'matrix-multiple') {
      const columns: LabeledItem[] = matrixColumns.map((col, idx) => ({
        id: `c${idx + 1}`,
        text: col,
      }));
      const colNameToId = new Map<string, string>();
      columns.forEach((c) => colNameToId.set(c.text.toLowerCase(), c.id));

      const rows: LabeledItem[] = [];
      const correctMatrix: Record<string, string[]> = {};
      matrixRows.forEach((row, idx) => {
        const rId = `r${idx + 1}`;
        rows.push({ id: rId, text: row.text });
        correctMatrix[rId] = row.selectedCols.map(
          (colName) => colNameToId.get(colName.toLowerCase()) ?? colName
        );
      });

      const mxq: MatrixQuestion = {
        id: qId,
        type: 'matrix',
        matrixMode: parsedHeading.kind === 'matrix-single' ? 'single-per-row' : 'multiple-per-row',
        points: parsedHeading.points,
        prompt: promptText,
        columns,
        rows,
        correctMatrix,
        explanation: explanationText,
      };
      question = mxq;
    } else if (parsedHeading.kind === 'cloze') {
      const { normalizedPrompt, blanks } = extractClozeBlanks(promptText);
      const cq: ClozeQuestion = {
        id: qId,
        type: 'cloze',
        points: parsedHeading.points,
        prompt: normalizedPrompt,
        blanks,
        explanation: explanationText,
      };
      question = cq;
    } else if (
      parsedHeading.kind === 'single' ||
      (radioOptions.length > 0 && checkOptions.length === 0)
    ) {
      const options: QuestionOption[] = radioOptions.map((o) => ({
        id: o.id,
        text: o.text,
        pinToBottom: o.pinToBottom,
      }));
      const correctIds = radioOptions.filter((o) => o.correct).map((o) => o.id);
      const sq: SingleQuestion = {
        id: qId,
        type: 'single',
        points: parsedHeading.points,
        prompt: promptText,
        options,
        correctOptionIds: [correctIds[0] ?? ''] as [string],
        explanation: explanationText,
      };
      if (correctIds.length !== 1) {
        (sq as unknown as { correctOptionIds: string[] }).correctOptionIds = correctIds;
      }
      question = sq;
    } else {
      const options: QuestionOption[] = checkOptions.map((o) => ({
        id: o.id,
        text: o.text,
        pinToBottom: o.pinToBottom,
      }));
      const mq: MultipleQuestion = {
        id: qId,
        type: 'multiple',
        points: parsedHeading.points,
        prompt: promptText,
        options,
        correctOptionIds: checkOptions.filter((o) => o.correct).map((o) => o.id),
        explanation: explanationText,
      };
      question = mq;
    }

    const qIssues = validateQuestion(question, { line: block.headingLine });
    errors.push(...qIssues);
    questions.push(question);
  });

  if (errors.length > 0) {
    return { errors };
  }

  return {
    quiz: {
      schemaVersion: '1.1',
      title: title || 'QCM',
      description,
      questions,
    },
    errors: [],
  };
}

export { serializeQuizToMarkdown } from './markdownSerializer';
