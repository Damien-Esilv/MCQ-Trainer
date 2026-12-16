import type { Question, QuestionEvaluation, UserAnswer } from './models/quiz';

export interface ErrorSheetLabels {
  headingPrefix: string;
  dateLabel: string;
  yourAnswer: string;
  expectedAnswer: string;
  notAnswered: string;
  emptySelection: string;
  explanation: string;
  scoreLabel: string;
}

function formatUserChoiceText(
  q: Extract<Question, { type: 'single' | 'multiple' }>,
  answer: UserAnswer | undefined,
  labels: ErrorSheetLabels
): string {
  if (!answer || answer.type !== 'choice') return labels.notAnswered;
  if (answer.selectedOptionIds.length === 0) {
    return answer.explicitEmpty ? labels.emptySelection : labels.notAnswered;
  }
  const map = new Map(q.options.map((o) => [o.id, o.text]));
  return answer.selectedOptionIds.map((id) => map.get(id) ?? id).join(' ; ');
}

function formatExpectedAnswer(q: Question, labels: ErrorSheetLabels): string {
  if (q.type === 'single' || q.type === 'multiple') {
    if (q.correctOptionIds.length === 0) return labels.emptySelection;
    const map = new Map(q.options.map((o) => [o.id, o.text]));
    return q.correctOptionIds.map((id) => map.get(id) ?? id).join(' ; ');
  }
  if (q.type === 'ordering') {
    const map = new Map(q.items.map((i) => [i.id, i.text]));
    return q.correctOrder.map((id, idx) => `${idx + 1}. ${map.get(id) ?? id}`).join(' / ');
  }
  if (q.type === 'matching') {
    const rightMap = new Map(q.rightItems.map((r) => [r.id, r.text]));
    return q.leftItems
      .map((l) => {
        const targets = (q.correctMatches[l.id] ?? []).map((rid) => rightMap.get(rid) ?? rid);
        return `${l.text} -> ${targets.join(', ') || '-'}`;
      })
      .join(' | ');
  }
  if (q.type === 'matrix') {
    const colMap = new Map(q.columns.map((c) => [c.id, c.text]));
    return q.rows
      .map((r) => {
        const cols = (q.correctMatrix[r.id] ?? []).map((cid) => colMap.get(cid) ?? cid);
        return `${r.text}: ${cols.join(', ')}`;
      })
      .join(' | ');
  }
  return Object.entries(q.blanks)
    .map(([id, b]) => `{{${id}}} = ${b.correctOption}`)
    .join(' | ');
}

function formatUserAnswer(
  q: Question,
  answer: UserAnswer | undefined,
  labels: ErrorSheetLabels
): string {
  if (q.type === 'single' || q.type === 'multiple') {
    return formatUserChoiceText(q, answer, labels);
  }
  if (!answer) return labels.notAnswered;
  if (q.type === 'ordering' && answer.type === 'ordering') {
    const map = new Map(q.items.map((i) => [i.id, i.text]));
    return answer.orderedIds.map((id, idx) => `${idx + 1}. ${map.get(id) ?? id}`).join(' / ');
  }
  if (q.type === 'matching' && answer.type === 'matching') {
    const rightMap = new Map(q.rightItems.map((r) => [r.id, r.text]));
    return q.leftItems
      .map((l) => {
        const targets = (answer.matches[l.id] ?? []).map((rid) => rightMap.get(rid) ?? rid);
        return `${l.text} -> ${targets.join(', ') || '-'}`;
      })
      .join(' | ');
  }
  if (q.type === 'matrix' && answer.type === 'matrix') {
    const colMap = new Map(q.columns.map((c) => [c.id, c.text]));
    return q.rows
      .map((r) => {
        const cols = (answer.selections[r.id] ?? []).map((cid) => colMap.get(cid) ?? cid);
        return `${r.text}: ${cols.join(', ') || '-'}`;
      })
      .join(' | ');
  }
  if (q.type === 'cloze' && answer.type === 'cloze') {
    return Object.keys(q.blanks)
      .map((id) => `{{${id}}} = ${answer.values[id] || '-'}`)
      .join(' | ');
  }
  return labels.notAnswered;
}

export function formatErrorSheetMarkdown(params: {
  quizTitle: string;
  createdAt: number;
  questions: Question[];
  answers: Record<string, UserAnswer>;
  evaluations: QuestionEvaluation[];
  labels: ErrorSheetLabels;
}): string {
  const { quizTitle, createdAt, questions, answers, evaluations, labels } = params;
  const evalMap = new Map(evaluations.map((ev) => [ev.questionId, ev]));
  const missed = questions.filter((q) => {
    const ev = evalMap.get(q.id);
    return ev && ev.outcome !== 'correct';
  });

  const dateStr = new Date(createdAt).toLocaleString();
  const lines: string[] = [
    `# ${labels.headingPrefix} — ${quizTitle}`,
    '',
    `*${labels.dateLabel}: ${dateStr}*`,
    '',
    '---',
    '',
  ];

  missed.forEach((q, idx) => {
    const ev = evalMap.get(q.id);
    const promptDisplay =
      q.type === 'cloze'
        ? q.prompt.replace(/\{\{(\w+)\}\}/g, (_, id: string) => `[____ (#${id})]`)
        : q.prompt;

    lines.push(
      `## #${idx + 1} (${labels.scoreLabel}: ${ev?.earnedPoints ?? 0} / ${ev?.maxPoints ?? q.points})`
    );
    lines.push('');
    lines.push(promptDisplay);
    lines.push('');
    lines.push(`- **${labels.yourAnswer}:** ${formatUserAnswer(q, answers[q.id], labels)}`);
    lines.push(`- **${labels.expectedAnswer}:** ${formatExpectedAnswer(q, labels)}`);
    if (q.explanation) {
      lines.push('');
      lines.push(`> **${labels.explanation}:** ${q.explanation.replace(/\n/g, '\n> ')}`);
    }
    lines.push('');
    lines.push('---');
    lines.push('');
  });

  return lines.join('\n');
}
