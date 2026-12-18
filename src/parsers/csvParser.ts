import type { ParseResult, Question, QuestionOption, ValidationIssue } from '../domain/models/quiz';
import { t } from '../i18n';

function detectDelimiter(headerLine: string): string {
  const candidates = [',', ';', '\t'];
  let best = ',';
  let bestCount = -1;
  for (const delim of candidates) {
    let inQuotes = false;
    let count = 0;
    for (let i = 0; i < headerLine.length; i += 1) {
      const ch = headerLine[i];
      if (ch === '"') inQuotes = !inQuotes;
      else if (ch === delim && !inQuotes) count += 1;
    }
    if (count > bestCount) {
      bestCount = count;
      best = delim;
    }
  }
  return best;
}

function parseCsvRows(input: string, delimiter: string): Array<{ line: number; cells: string[] }> {
  const text = input.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows: Array<{ line: number; cells: string[] }> = [];
  let cells: string[] = [];
  let current = '';
  let inQuotes = false;
  let lineNum = 1;
  let rowStartLine = 1;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        if (ch === '\n') lineNum += 1;
        current += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      cells.push(current.trim());
      current = '';
    } else if (ch === '\n') {
      cells.push(current.trim());
      if (cells.some((c) => c.length > 0)) {
        rows.push({ line: rowStartLine, cells });
      }
      cells = [];
      current = '';
      lineNum += 1;
      rowStartLine = lineNum;
    } else {
      current += ch;
    }
  }

  if (current.length > 0 || cells.length > 0) {
    cells.push(current.trim());
    if (cells.some((c) => c.length > 0)) {
      rows.push({ line: rowStartLine, cells });
    }
  }
  return rows;
}

function normalizeHeader(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '');
}

function resolveCorrectOptionIds(rawAnswer: string, options: QuestionOption[]): string[] {
  const tokens = rawAnswer
    .split(/[|;,]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const matched = new Set<string>();
  for (const token of tokens) {
    const upper = token.toUpperCase();
    // Letter index (A, B, C...)
    if (/^[A-Z]$/.test(upper)) {
      const idx = upper.charCodeAt(0) - 65;
      if (options[idx]) {
        matched.add(options[idx].id);
        continue;
      }
    }
    // 1-based numeric index
    if (/^\d+$/.test(token)) {
      const idx = Number(token) - 1;
      if (options[idx]) {
        matched.add(options[idx].id);
        continue;
      }
    }
    // Exact text match (case-insensitive)
    const lower = token.toLowerCase();
    const byText = options.find((o) => o.text.toLowerCase() === lower);
    if (byText) {
      matched.add(byText.id);
    }
  }
  return Array.from(matched);
}

export function parseCsvQuiz(raw: string, titleFallback = 'CSV MCQ'): ParseResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { errors: [{ line: 1, message: t('validation.emptyInput') }] };
  }

  const firstLine = trimmed.split(/\r?\n/)[0] ?? '';
  const delimiter = detectDelimiter(firstLine);
  const rows = parseCsvRows(trimmed, delimiter);

  if (rows.length < 2) {
    return { errors: [{ line: 1, message: t('validation.csvNeedHeaderAndRow') }] };
  }

  const headers = rows[0].cells.map(normalizeHeader);
  const findCol = (aliases: string[]): number =>
    headers.findIndex((h) => aliases.includes(h));

  const promptIdx = findCol(['question', 'prompt', 'enonce', 'stem', 'q']);
  const typeIdx = findCol(['type', 'kind']);
  const optionsColIdx = findCol(['options', 'choices', 'choix', 'reponses']);
  const answerIdx = findCol(['correct', 'answer', 'answers', 'reponse', 'reponsescorrectes', 'solution']);
  const explanationIdx = findCol(['explanation', 'explication', 'feedback', 'rationale']);
  const pointsIdx = findCol(['points', 'point', 'score', 'weight']);

  const optionLetterCols: number[] = [];
  headers.forEach((h, idx) => {
    if (/^(option|choice|choix|opt|answer|reponse)?[a-f1-6]$/.test(h) && idx !== answerIdx) {
      optionLetterCols.push(idx);
    }
  });

  if (promptIdx === -1) {
    return { errors: [{ line: 1, message: t('validation.csvMissingPromptColumn') }] };
  }
  if (answerIdx === -1) {
    return { errors: [{ line: 1, message: t('validation.csvMissingAnswerColumn') }] };
  }
  if (optionsColIdx === -1 && optionLetterCols.length < 2) {
    return { errors: [{ line: 1, message: t('validation.csvMissingOptionsColumns') }] };
  }

  const errors: ValidationIssue[] = [];
  const questions: Question[] = [];

  for (let r = 1; r < rows.length; r += 1) {
    const { line, cells } = rows[r];
    const prompt = (cells[promptIdx] ?? '').trim();
    if (!prompt) {
      errors.push({ line, message: t('validation.csvRowEmptyPrompt', { line }) });
      continue;
    }

    const rawOptions: string[] = [];
    if (optionsColIdx !== -1 && cells[optionsColIdx]) {
      for (const part of cells[optionsColIdx].split('|')) {
        const cleaned = part.trim();
        if (cleaned) rawOptions.push(cleaned);
      }
    } else {
      for (const idx of optionLetterCols) {
        const val = (cells[idx] ?? '').trim();
        if (val) rawOptions.push(val);
      }
    }

    if (rawOptions.length < 2) {
      errors.push({ line, message: t('validation.csvRowMinOptions', { line }) });
      continue;
    }

    const options: QuestionOption[] = rawOptions.map((text, idx) => ({
      id: `opt_${idx + 1}`,
      text,
    }));

    const rawAnswer = (cells[answerIdx] ?? '').trim();
    const correctIds = resolveCorrectOptionIds(rawAnswer, options);
    const rawType = typeIdx !== -1 ? (cells[typeIdx] ?? '').trim().toLowerCase() : '';
    const isMultiple =
      rawType === 'multiple' || rawType === 'multi' || correctIds.length !== 1;

    if (!isMultiple && correctIds.length !== 1) {
      errors.push({ line, message: t('validation.csvRowInvalidAnswer', { line }) });
      continue;
    }
    if (isMultiple && rawAnswer && correctIds.length === 0) {
      errors.push({ line, message: t('validation.csvRowInvalidAnswer', { line }) });
      continue;
    }

    const rawPoints = pointsIdx !== -1 ? Number((cells[pointsIdx] ?? '').replace(',', '.')) : 1;
    const points = Number.isFinite(rawPoints) && rawPoints > 0 ? rawPoints : 1;
    const explanation =
      explanationIdx !== -1 && cells[explanationIdx]?.trim()
        ? cells[explanationIdx].trim()
        : undefined;

    if (isMultiple) {
      questions.push({
        id: `q_${questions.length + 1}`,
        type: 'multiple',
        points,
        prompt,
        options,
        correctOptionIds: correctIds,
        explanation,
      });
    } else {
      questions.push({
        id: `q_${questions.length + 1}`,
        type: 'single',
        points,
        prompt,
        options,
        correctOptionIds: [correctIds[0]],
        explanation,
      });
    }
  }

  if (errors.length > 0) {
    return { errors };
  }
  if (questions.length === 0) {
    return { errors: [{ line: 1, message: t('validation.noQuestions') }] };
  }

  return {
    quiz: {
      schemaVersion: '1.1',
      title: titleFallback,
      description: '',
      questions,
    },
    errors: [],
  };
}
