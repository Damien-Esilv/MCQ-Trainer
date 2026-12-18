import type { ParseResult, Question, ValidationIssue } from '../domain/models/quiz';
import { t } from '../i18n';

export function parseMoodleAiken(raw: string, titleFallback = 'Moodle Aiken MCQ'): ParseResult {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const questions: Question[] = [];
  const errors: ValidationIssue[] = [];

  let currentPromptLines: string[] = [];
  let currentOptions: Array<{ letter: string; id: string; text: string }> = [];

  const flushErrorIfIncomplete = (lineNum: number) => {
    if (currentOptions.length > 0) {
      errors.push({ line: lineNum, message: t('validation.aikenMissingAnswer', { line: lineNum }) });
    }
    currentPromptLines = [];
    currentOptions = [];
  };

  for (let i = 0; i < lines.length; i += 1) {
    const lineNum = i + 1;
    const trimmed = lines[i].trim();

    if (!trimmed) {
      if (currentOptions.length > 0) flushErrorIfIncomplete(lineNum);
      continue;
    }

    const ansMatch = trimmed.match(/^ANSWER\s*:\s*([A-Z](?:\s*,\s*[A-Z])*)$/i);
    if (ansMatch) {
      const prompt = currentPromptLines.join('\n').trim();
      if (!prompt || currentOptions.length < 2) {
        errors.push({ line: lineNum, message: t('validation.aikenInvalidBlock', { line: lineNum }) });
      } else {
        const letters = ansMatch[1]
          .toUpperCase()
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const correctIds = letters
          .map((l) => currentOptions.find((o) => o.letter === l)?.id)
          .filter((id): id is string => Boolean(id));

        if (correctIds.length === 0) {
          errors.push({ line: lineNum, message: t('validation.aikenInvalidAnswer', { line: lineNum }) });
        } else if (correctIds.length === 1) {
          questions.push({
            id: `q_${questions.length + 1}`,
            type: 'single',
            points: 1,
            prompt,
            options: currentOptions.map(({ id, text }) => ({ id, text })),
            correctOptionIds: [correctIds[0]],
          });
        } else {
          questions.push({
            id: `q_${questions.length + 1}`,
            type: 'multiple',
            points: 1,
            prompt,
            options: currentOptions.map(({ id, text }) => ({ id, text })),
            correctOptionIds: correctIds,
          });
        }
      }
      currentPromptLines = [];
      currentOptions = [];
      continue;
    }

    const optMatch = trimmed.match(/^([A-Z])[.)]\s+(.+)$/);
    if (optMatch && currentPromptLines.length > 0) {
      currentOptions.push({
        letter: optMatch[1].toUpperCase(),
        id: `opt_${currentOptions.length + 1}`,
        text: optMatch[2].trim(),
      });
      continue;
    }

    if (currentOptions.length > 0) {
      flushErrorIfIncomplete(lineNum);
    }
    currentPromptLines.push(trimmed);
  }

  if (currentOptions.length > 0) {
    flushErrorIfIncomplete(lines.length);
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
