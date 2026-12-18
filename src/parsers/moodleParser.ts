import type {
  ClozeBlank,
  LabeledItem,
  ParseResult,
  Question,
  QuestionOption,
  ValidationIssue,
} from '../domain/models/quiz';
import { t } from '../i18n';
import { parseMoodleAiken } from './aikenParser';

export { parseMoodleAiken };
export type MoodleVariant = 'moodle-xml' | 'moodle-gift' | 'moodle-aiken';

function decodeXmlEntities(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

function stripHtmlToText(raw: string): string {
  const decoded = decodeXmlEntities(raw);
  return decoded
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>\s*<p[^>]*>/gi, '\n\n')
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<(?:strong|b)[^>]*>([\s\S]*?)<\/(?:strong|b)>/gi, '**$1**')
    .replace(/<(?:em|i)[^>]*>([\s\S]*?)<\/(?:em|i)>/gi, '*$1*')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractTagText(block: string, tagName: string): string {
  const re = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const m = block.match(re);
  if (!m) return '';
  const inner = m[1];
  const textMatch = inner.match(/<text\b[^>]*>([\s\S]*?)<\/text>/i);
  return stripHtmlToText(textMatch ? textMatch[1] : inner);
}

function parseClozePrompt(promptWithCloze: string): {
  prompt: string;
  blanks: Record<string, ClozeBlank>;
} | null {
  const blanks: Record<string, ClozeBlank> = {};
  let blankIdx = 0;
  const clozeRegex = /\{\d*:(?:MULTICHOICE|MC|MULTICHOICE_S|MCS|MULTICHOICE_V|MCV):([^}]+)\}/gi;
  const transformed = promptWithCloze.replace(clozeRegex, (_, body: string) => {
    blankIdx += 1;
    const key = `b${blankIdx}`;
    const parts = body.split(/(?<!\\)~/).filter((p) => p.length > 0);
    const options: string[] = [];
    let correctOption = '';
    for (const part of parts) {
      const cleaned = part.split('#')[0].trim();
      if (!cleaned) continue;
      const isCorrect = cleaned.startsWith('=') || /^%100%/.test(cleaned);
      const text = cleaned.replace(/^=/, '').replace(/^%-?\d+(?:\.\d+)?%/, '').trim();
      if (!text) continue;
      options.push(text);
      if (isCorrect && !correctOption) correctOption = text;
    }
    if (options.length >= 2 && correctOption) {
      blanks[key] = { options, correctOption };
      return `{{${key}}}`;
    }
    return `{{${key}}}`;
  });

  if (Object.keys(blanks).length === 0) return null;
  return { prompt: transformed, blanks };
}

export function parseMoodleXml(raw: string, titleFallback = 'Moodle XML MCQ'): ParseResult {
  const questions: Question[] = [];
  const errors: ValidationIssue[] = [];
  const qRegex = /<question\b([^>]*)>([\s\S]*?)<\/question>/gi;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = qRegex.exec(raw)) !== null) {
    const attrs = match[1] ?? '';
    const body = match[2] ?? '';
    const typeMatch = attrs.match(/type\s*=\s*["']([^"']+)["']/i);
    const qType = (typeMatch?.[1] ?? '').toLowerCase();
    if (!qType || qType === 'category' || qType === 'description') continue;

    idx += 1;
    const prompt = extractTagText(body, 'questiontext');
    const explanation = extractTagText(body, 'generalfeedback') || undefined;
    const rawGrade = Number(extractTagText(body, 'defaultgrade') || '1');
    const points = Number.isFinite(rawGrade) && rawGrade > 0 ? rawGrade : 1;

    if (!prompt) {
      errors.push({ message: t('validation.moodleEmptyPrompt', { index: idx }) });
      continue;
    }

    if (qType === 'multichoice' || qType === 'truefalse') {
      const singleTag = extractTagText(body, 'single').toLowerCase();
      const answerRegex = /<answer\b([^>]*)>([\s\S]*?)<\/answer>/gi;
      const options: QuestionOption[] = [];
      const correctIds: string[] = [];
      let aMatch: RegExpExecArray | null;
      while ((aMatch = answerRegex.exec(body)) !== null) {
        const aAttrs = aMatch[1] ?? '';
        const aBody = aMatch[2] ?? '';
        const fracMatch = aAttrs.match(/fraction\s*=\s*["']([^"']+)["']/i);
        const fraction = Number(fracMatch?.[1] ?? '0');
        const textMatch = aBody.match(/<text\b[^>]*>([\s\S]*?)<\/text>/i);
        const optText = stripHtmlToText(textMatch ? textMatch[1] : aBody);
        if (!optText) continue;
        const optId = `opt_${options.length + 1}`;
        options.push({ id: optId, text: optText });
        if (fraction > 0) correctIds.push(optId);
      }

      if (options.length < 2) {
        errors.push({ message: t('validation.moodleMinOptions', { index: idx }) });
        continue;
      }

      const isSingle = qType === 'truefalse' || (singleTag !== 'false' && correctIds.length === 1);
      if (isSingle && correctIds.length === 1) {
        questions.push({
          id: `q_${questions.length + 1}`,
          type: 'single',
          points,
          prompt,
          options,
          correctOptionIds: [correctIds[0]],
          explanation,
        });
      } else {
        questions.push({
          id: `q_${questions.length + 1}`,
          type: 'multiple',
          points,
          prompt,
          options,
          correctOptionIds: correctIds,
          explanation,
        });
      }
      continue;
    }

    if (qType === 'matching') {
      const subRegex = /<subquestion\b[^>]*>([\s\S]*?)<\/subquestion>/gi;
      const leftItems: LabeledItem[] = [];
      const rightMap = new Map<string, string>();
      const rightItems: LabeledItem[] = [];
      const correctMatches: Record<string, string[]> = {};
      let sMatch: RegExpExecArray | null;

      while ((sMatch = subRegex.exec(body)) !== null) {
        const sBody = sMatch[1] ?? '';
        const answerText = extractTagText(sBody, 'answer');
        const withoutAnswer = sBody.replace(/<answer\b[^>]*>[\s\S]*?<\/answer>/gi, '');
        const leftText = stripHtmlToText(
          withoutAnswer.match(/<text\b[^>]*>([\s\S]*?)<\/text>/i)?.[1] ?? withoutAnswer
        );
        if (!answerText) continue;
        let rightId = rightMap.get(answerText);
        if (!rightId) {
          rightId = `r_${rightItems.length + 1}`;
          rightMap.set(answerText, rightId);
          rightItems.push({ id: rightId, text: answerText });
        }
        if (leftText) {
          const leftId = `l_${leftItems.length + 1}`;
          leftItems.push({ id: leftId, text: leftText });
          correctMatches[leftId] = [rightId];
        }
      }

      if (leftItems.length >= 2 && rightItems.length >= 2) {
        questions.push({
          id: `q_${questions.length + 1}`,
          type: 'matching',
          matchingMode: 'one-to-one',
          points,
          prompt,
          leftItems,
          rightItems,
          correctMatches,
          explanation,
        });
      }
      continue;
    }

    if (qType === 'cloze') {
      const cloze = parseClozePrompt(prompt);
      if (cloze) {
        questions.push({
          id: `q_${questions.length + 1}`,
          type: 'cloze',
          points,
          prompt: cloze.prompt,
          blanks: cloze.blanks,
          explanation,
        });
      }
    }
  }

  if (errors.length > 0) return { errors };
  if (questions.length === 0) {
    return { errors: [{ message: t('validation.noQuestions') }] };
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

export function parseMoodleGift(raw: string, titleFallback = 'Moodle GIFT MCQ'): ParseResult {
  const cleaned = raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('$CATEGORY:'))
    .join('\n')
    .trim();

  if (!cleaned) {
    return { errors: [{ line: 1, message: t('validation.emptyInput') }] };
  }

  const blocks = cleaned.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  const questions: Question[] = [];
  const errors: ValidationIssue[] = [];

  for (let bIdx = 0; bIdx < blocks.length; bIdx += 1) {
    const block = blocks[bIdx];
    const openIdx = block.indexOf('{');
    const closeIdx = block.lastIndexOf('}');
    if (openIdx === -1 || closeIdx <= openIdx) continue;

    let stem = block.slice(0, openIdx).trim();
    const after = block.slice(closeIdx + 1).trim();
    const answerBlock = block.slice(openIdx + 1, closeIdx).trim();

    stem = stem.replace(/^::[^:]+::\s*/, '').replace(/^\[(html|markdown|moodle|plain)\]\s*/i, '').trim();
    const prompt = after ? `${stem} ___ ${after}` : stem;
    if (!prompt) {
      errors.push({ message: t('validation.moodleEmptyPrompt', { index: bIdx + 1 }) });
      continue;
    }

    // True / False
    if (/^(T|TRUE|F|FALSE)(#.*)?$/i.test(answerBlock)) {
      const [tfPart, fb] = answerBlock.split('#');
      const isTrue = tfPart.trim().toUpperCase().startsWith('T');
      questions.push({
        id: `q_${questions.length + 1}`,
        type: 'single',
        points: 1,
        prompt,
        options: [
          { id: 'opt_1', text: 'True' },
          { id: 'opt_2', text: 'False' },
        ],
        correctOptionIds: [isTrue ? 'opt_1' : 'opt_2'],
        explanation: fb?.trim() || undefined,
      });
      continue;
    }

    // Matching (=left -> right)
    if (answerBlock.includes('->')) {
      const pairs = answerBlock
        .split(/(?<!\\)=/)
        .map((s) => s.trim())
        .filter(Boolean);
      const leftItems: LabeledItem[] = [];
      const rightItems: LabeledItem[] = [];
      const rightMap = new Map<string, string>();
      const correctMatches: Record<string, string[]> = {};

      for (const pair of pairs) {
        const [left, right] = pair.split('->').map((s) => s.trim());
        if (!left || !right) continue;
        const leftId = `l_${leftItems.length + 1}`;
        leftItems.push({ id: leftId, text: left });
        let rightId = rightMap.get(right);
        if (!rightId) {
          rightId = `r_${rightItems.length + 1}`;
          rightMap.set(right, rightId);
          rightItems.push({ id: rightId, text: right });
        }
        correctMatches[leftId] = [rightId];
      }
      if (leftItems.length >= 2) {
        questions.push({
          id: `q_${questions.length + 1}`,
          type: 'matching',
          matchingMode: 'one-to-one',
          points: 1,
          prompt,
          leftItems,
          rightItems,
          correctMatches,
        });
      }
      continue;
    }

    // Choice (=correct / ~wrong / ~%50%partial)
    const tokenRegex = /([=~])([^=~]+)/g;
    const options: QuestionOption[] = [];
    const correctIds: string[] = [];
    const feedbacks: string[] = [];
    let hasWeightedMultiple = false;
    let tok: RegExpExecArray | null;

    while ((tok = tokenRegex.exec(answerBlock)) !== null) {
      const marker = tok[1];
      const rawChoice = tok[2].trim();
      if (!rawChoice) continue;
      const [choicePart, fb] = rawChoice.split('#');
      let text = choicePart.trim();
      let isCorrect = marker === '=';

      const weightMatch = text.match(/^%(-?\d+(?:\.\d+)?)%\s*/);
      if (weightMatch) {
        const weight = Number(weightMatch[1]);
        text = text.slice(weightMatch[0].length).trim();
        if (weight > 0) {
          isCorrect = true;
          hasWeightedMultiple = true;
        }
      }
      if (!text) continue;
      const optId = `opt_${options.length + 1}`;
      options.push({ id: optId, text });
      if (isCorrect) correctIds.push(optId);
      if (fb?.trim()) feedbacks.push(fb.trim());
    }

    if (options.length < 2) {
      errors.push({ message: t('validation.moodleMinOptions', { index: bIdx + 1 }) });
      continue;
    }

    const explanation = feedbacks.length > 0 ? feedbacks.join(' — ') : undefined;
    if (!hasWeightedMultiple && correctIds.length === 1) {
      questions.push({
        id: `q_${questions.length + 1}`,
        type: 'single',
        points: 1,
        prompt,
        options,
        correctOptionIds: [correctIds[0]],
        explanation,
      });
    } else {
      questions.push({
        id: `q_${questions.length + 1}`,
        type: 'multiple',
        points: 1,
        prompt,
        options,
        correctOptionIds: correctIds,
        explanation,
      });
    }
  }

  if (errors.length > 0) return { errors };
  if (questions.length === 0) {
    return { errors: [{ message: t('validation.noQuestions') }] };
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

export function detectMoodleVariant(text: string): MoodleVariant {
  const trimmed = text.trim();
  if (/<\?xml|<quiz\b|<question\b/i.test(trimmed)) return 'moodle-xml';
  if (/^ANSWER\s*:\s*[A-Z]/im.test(trimmed)) return 'moodle-aiken';
  return 'moodle-gift';
}

export function parseMoodleQuiz(
  raw: string,
  variant?: MoodleVariant,
  titleFallback?: string
): ParseResult {
  const resolved = variant ?? detectMoodleVariant(raw);
  if (resolved === 'moodle-xml') return parseMoodleXml(raw, titleFallback);
  if (resolved === 'moodle-aiken') return parseMoodleAiken(raw, titleFallback);
  return parseMoodleGift(raw, titleFallback);
}
