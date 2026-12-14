import { t } from '../i18n';
import type {
  ClozeQuestion,
  MatchingQuestion,
  MatrixQuestion,
  MultipleQuestion,
  OrderingQuestion,
  ParseResult,
  Question,
  QuestionOption,
  Quiz,
  SessionSettings,
  SingleQuestion,
  ValidationIssue,
} from '../domain/models/quiz';
import { validateQuestion } from '../domain/validators/quizValidator';
import { unwrapOuterCodeFence } from './markdownHelpers';

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function asString(val: unknown): string | undefined {
  return typeof val === 'string' ? val : undefined;
}

function asStringArray(val: unknown): string[] | undefined {
  if (!Array.isArray(val)) return undefined;
  return val.every((v) => typeof v === 'string') ? (val as string[]) : undefined;
}

function parseOptions(raw: unknown): QuestionOption[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const result: QuestionOption[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!isRecord(item)) return undefined;
    const id = asString(item.id) ?? String(i + 1);
    const text = asString(item.text);
    if (text === undefined) return undefined;
    result.push({
      id,
      text,
      pinToBottom: item.pinToBottom === true ? true : undefined,
    });
  }
  return result;
}

function parseLabeledItems(raw: unknown): Array<{ id: string; text: string }> | undefined {
  if (!Array.isArray(raw)) return undefined;
  const result: Array<{ id: string; text: string }> = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    if (!isRecord(item)) return undefined;
    const id = asString(item.id) ?? String(i + 1);
    const text = asString(item.text);
    if (text === undefined) return undefined;
    result.push({ id, text });
  }
  return result;
}

function parseStringRecordOfArrays(raw: unknown): Record<string, string[]> | undefined {
  if (!isRecord(raw)) return undefined;
  const out: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(raw)) {
    const arr = asStringArray(v);
    if (!arr) return undefined;
    out[k] = arr;
  }
  return out;
}

function parseDefaultSettings(raw: unknown): Partial<SessionSettings> | undefined {
  if (!isRecord(raw)) return undefined;
  const result: Partial<SessionSettings> = {};
  if (
    raw.cardinalityMode === 'per-question' ||
    raw.cardinalityMode === 'force-multiple' ||
    raw.cardinalityMode === 'force-single'
  ) {
    result.cardinalityMode = raw.cardinalityMode;
  }
  if (typeof raw.shuffleQuestions === 'boolean') {
    result.shuffleQuestions = raw.shuffleQuestions;
  }
  if (typeof raw.shuffleOptions === 'boolean') {
    result.shuffleOptions = raw.shuffleOptions;
  }
  if (isRecord(raw.negativeMarking)) {
    const nm = raw.negativeMarking;
    result.negativeMarking = {
      enabled: typeof nm.enabled === 'boolean' ? nm.enabled : false,
      correctPoints: typeof nm.correctPoints === 'number' ? nm.correctPoints : 1,
      wrongPenalty: typeof nm.wrongPenalty === 'number' ? nm.wrongPenalty : 0.5,
      unansweredPenalty: typeof nm.unansweredPenalty === 'number' ? nm.unansweredPenalty : 0,
      multiChoiceStrategy:
        nm.multiChoiceStrategy === 'all-or-nothing' ? 'all-or-nothing' : 'proportional',
      floorPerQuestionAtZero:
        typeof nm.floorPerQuestionAtZero === 'boolean' ? nm.floorPerQuestionAtZero : true,
      floorTotalAtZero: typeof nm.floorTotalAtZero === 'boolean' ? nm.floorTotalAtZero : true,
    };
  }
  return result;
}

export function parseJsonQuiz(input: string): ParseResult {
  const trimmed = unwrapOuterCodeFence(input.replace(/\r\n/g, '\n')).trim();
  if (!trimmed) {
    return { errors: [{ message: t('validation.emptyInput') }] };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return { errors: [{ message: t('validation.invalidJson', { detail }) }] };
  }

  if (!isRecord(parsed)) {
    return { errors: [{ keyPath: '$', message: t('validation.missingKey', { path: '$' }) }] };
  }

  const errors: ValidationIssue[] = [];
  const title = asString(parsed.title)?.trim();
  if (!title) {
    errors.push({ keyPath: 'title', message: t('validation.missingKey', { path: 'title' }) });
  }

  if (!Array.isArray(parsed.questions)) {
    errors.push({
      keyPath: 'questions',
      message: t('validation.missingKey', { path: 'questions' }),
    });
    return { errors };
  }

  if (parsed.questions.length === 0) {
    errors.push({ keyPath: 'questions', message: t('validation.noQuestions') });
    return { errors };
  }

  const questions: Question[] = [];

  parsed.questions.forEach((rawQ, idx) => {
    const path = `questions[${idx}]`;
    if (!isRecord(rawQ)) {
      errors.push({ keyPath: path, message: t('validation.missingKey', { path }) });
      return;
    }

    const id = asString(rawQ.id)?.trim() || `q${idx + 1}`;
    const rawType = asString(rawQ.type);
    const normalizedType = rawType === 'boolean' ? 'single' : rawType;
    const points = typeof rawQ.points === 'number' ? rawQ.points : 1;
    const prompt = asString(rawQ.prompt) ?? '';
    const explanation = asString(rawQ.explanation);

    if (
      normalizedType !== 'single' &&
      normalizedType !== 'multiple' &&
      normalizedType !== 'matching' &&
      normalizedType !== 'ordering' &&
      normalizedType !== 'matrix' &&
      normalizedType !== 'cloze'
    ) {
      errors.push({
        keyPath: `${path}.type`,
        message: t('validation.missingKey', { path: `${path}.type` }),
      });
      return;
    }

    let question: Question | null = null;

    if (normalizedType === 'single') {
      const options = parseOptions(rawQ.options);
      const correctOptionIds = asStringArray(rawQ.correctOptionIds);
      if (!options) {
        errors.push({
          keyPath: `${path}.options`,
          message: t('validation.missingKey', { path: `${path}.options` }),
        });
        return;
      }
      if (!correctOptionIds) {
        errors.push({
          keyPath: `${path}.correctOptionIds`,
          message: t('validation.missingKey', { path: `${path}.correctOptionIds` }),
        });
        return;
      }
      question = {
        id,
        type: 'single',
        points,
        prompt,
        options,
        correctOptionIds: [correctOptionIds[0] ?? ''] as [string],
        explanation,
      };
      // Conserver la longueur exacte pour que le validateur détecte 0 ou >1 bonne réponse
      if (correctOptionIds.length !== 1) {
        (question as unknown as { correctOptionIds: string[] }).correctOptionIds = correctOptionIds;
      }
    } else if (normalizedType === 'multiple') {
      const options = parseOptions(rawQ.options);
      const correctOptionIds = asStringArray(rawQ.correctOptionIds) ?? [];
      if (!options) {
        errors.push({
          keyPath: `${path}.options`,
          message: t('validation.missingKey', { path: `${path}.options` }),
        });
        return;
      }
      if (rawQ.correctOptionIds !== undefined && !Array.isArray(rawQ.correctOptionIds)) {
        errors.push({
          keyPath: `${path}.correctOptionIds`,
          message: t('validation.missingKey', { path: `${path}.correctOptionIds` }),
        });
        return;
      }
      const mq: MultipleQuestion = {
        id,
        type: 'multiple',
        points,
        prompt,
        options,
        correctOptionIds,
        explanation,
      };
      question = mq;
    } else if (normalizedType === 'matching') {
      const leftItems = parseLabeledItems(rawQ.leftItems);
      const rightItems = parseLabeledItems(rawQ.rightItems);
      const correctMatches = parseStringRecordOfArrays(rawQ.correctMatches);
      if (!leftItems) {
        errors.push({
          keyPath: `${path}.leftItems`,
          message: t('validation.missingKey', { path: `${path}.leftItems` }),
        });
        return;
      }
      if (!rightItems) {
        errors.push({
          keyPath: `${path}.rightItems`,
          message: t('validation.missingKey', { path: `${path}.rightItems` }),
        });
        return;
      }
      if (!correctMatches) {
        errors.push({
          keyPath: `${path}.correctMatches`,
          message: t('validation.missingKey', { path: `${path}.correctMatches` }),
        });
        return;
      }
      const matchingMode =
        rawQ.matchingMode === 'one-to-one' ? 'one-to-one' : 'one-to-many';
      const mq: MatchingQuestion = {
        id,
        type: 'matching',
        matchingMode,
        points,
        prompt,
        leftItems,
        rightItems,
        correctMatches,
        explanation,
      };
      question = mq;
    } else if (normalizedType === 'ordering') {
      const items = parseLabeledItems(rawQ.items);
      const correctOrder = asStringArray(rawQ.correctOrder);
      if (!items) {
        errors.push({
          keyPath: `${path}.items`,
          message: t('validation.missingKey', { path: `${path}.items` }),
        });
        return;
      }
      if (!correctOrder) {
        errors.push({
          keyPath: `${path}.correctOrder`,
          message: t('validation.missingKey', { path: `${path}.correctOrder` }),
        });
        return;
      }
      const oq: OrderingQuestion = {
        id,
        type: 'ordering',
        points,
        prompt,
        items,
        correctOrder,
        explanation,
      };
      question = oq;
    } else if (normalizedType === 'matrix') {
      const columns = parseLabeledItems(rawQ.columns);
      const rows = parseLabeledItems(rawQ.rows);
      const correctMatrix = parseStringRecordOfArrays(rawQ.correctMatrix);
      if (!columns) {
        errors.push({
          keyPath: `${path}.columns`,
          message: t('validation.missingKey', { path: `${path}.columns` }),
        });
        return;
      }
      if (!rows) {
        errors.push({
          keyPath: `${path}.rows`,
          message: t('validation.missingKey', { path: `${path}.rows` }),
        });
        return;
      }
      if (!correctMatrix) {
        errors.push({
          keyPath: `${path}.correctMatrix`,
          message: t('validation.missingKey', { path: `${path}.correctMatrix` }),
        });
        return;
      }
      const matrixMode =
        rawQ.matrixMode === 'multiple-per-row' ? 'multiple-per-row' : 'single-per-row';
      const mxq: MatrixQuestion = {
        id,
        type: 'matrix',
        matrixMode,
        points,
        prompt,
        columns,
        rows,
        correctMatrix,
        explanation,
      };
      question = mxq;
    } else if (normalizedType === 'cloze') {
      if (!isRecord(rawQ.blanks)) {
        errors.push({
          keyPath: `${path}.blanks`,
          message: t('validation.missingKey', { path: `${path}.blanks` }),
        });
        return;
      }
      const blanks: ClozeQuestion['blanks'] = {};
      for (const [bId, bVal] of Object.entries(rawQ.blanks)) {
        if (!isRecord(bVal)) continue;
        const opts = asStringArray(bVal.options);
        const correct = asString(bVal.correctOption);
        if (opts && correct !== undefined) {
          blanks[bId] = { options: opts, correctOption: correct };
        }
      }
      const cq: ClozeQuestion = {
        id,
        type: 'cloze',
        points,
        prompt,
        blanks,
        explanation,
      };
      question = cq;
    }

    if (question) {
      const qIssues = validateQuestion(question, { keyPath: path });
      errors.push(...qIssues);
      questions.push(question);
    }
  });

  if (errors.length > 0 || !title) {
    return { errors };
  }

  return {
    quiz: {
      schemaVersion: asString(parsed.schemaVersion) ?? '1.1',
      title,
      description: asString(parsed.description) ?? '',
      defaultSettings: parseDefaultSettings(parsed.defaultSettings),
      questions,
    },
    errors: [],
  };
}

export function serializeQuizToJson(quiz: Quiz): string {
  const payload = {
    schemaVersion: quiz.schemaVersion || '1.1',
    title: quiz.title,
    description: quiz.description,
    ...(quiz.defaultSettings ? { defaultSettings: quiz.defaultSettings } : {}),
    questions: quiz.questions.map((q) => {
      const base = { ...q };
      if (q.type === 'single') {
        const sq: SingleQuestion = q;
        return {
          ...sq,
          options: sq.options.map((o) =>
            o.pinToBottom ? { id: o.id, text: o.text, pinToBottom: true } : { id: o.id, text: o.text }
          ),
        };
      }
      return base;
    }),
  };
  return JSON.stringify(payload, null, 2);
}
