import type { Question, QuestionOption } from '../models/quiz';

export type RandomFn = () => number;

export function shuffleArray<T>(items: readonly T[], rng: RandomFn = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function shuffleOptionsWithPins(
  options: readonly QuestionOption[],
  rng: RandomFn = Math.random
): QuestionOption[] {
  const unpinned = options.filter((o) => !o.pinToBottom);
  const pinned = options.filter((o) => o.pinToBottom);
  return [...shuffleArray(unpinned, rng), ...pinned];
}

export function shuffleOrderingItems<T extends { id: string }>(
  items: readonly T[],
  correctOrder: readonly string[],
  rng: RandomFn = Math.random
): T[] {
  if (items.length <= 1) return [...items];

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const shuffled = shuffleArray(items, rng);
    const sameOrder = shuffled.every((item, idx) => item.id === correctOrder[idx]);
    if (!sameOrder) {
      return shuffled;
    }
  }

  // Fallback déterministe : rotation de 1 position pour garantir un ordre différent
  return [...items.slice(1), items[0]];
}

export function prepareSessionQuestions(
  questions: readonly Question[],
  options: {
    shuffleQuestions: boolean;
    shuffleOptions: boolean;
    questionLimit: number | null;
  },
  rng: RandomFn = Math.random
): Question[] {
  let prepared = options.shuffleQuestions
    ? shuffleArray(questions, rng)
    : [...questions];

  if (options.questionLimit !== null && options.questionLimit > 0) {
    prepared = prepared.slice(0, options.questionLimit);
  }

  return prepared.map((question) => {
    switch (question.type) {
      case 'single':
      case 'multiple':
        return {
          ...question,
          options: options.shuffleOptions
            ? shuffleOptionsWithPins(question.options, rng)
            : [...question.options],
        };
      case 'matching':
        return {
          ...question,
          leftItems: [...question.leftItems],
          rightItems: options.shuffleOptions
            ? shuffleArray(question.rightItems, rng)
            : [...question.rightItems],
        };
      case 'ordering':
        return {
          ...question,
          items: shuffleOrderingItems(question.items, question.correctOrder, rng),
        };
      case 'matrix':
        return {
          ...question,
          rows: options.shuffleOptions
            ? shuffleArray(question.rows, rng)
            : [...question.rows],
        };
      case 'cloze': {
        if (!options.shuffleOptions) return question;
        const shuffledBlanks: typeof question.blanks = {};
        for (const [blankId, blank] of Object.entries(question.blanks)) {
          shuffledBlanks[blankId] = {
            ...blank,
            options: shuffleArray(blank.options, rng),
          };
        }
        return {
          ...question,
          blanks: shuffledBlanks,
        };
      }
    }
  });
}
