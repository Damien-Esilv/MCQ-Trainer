import type { Quiz } from '../domain/models/quiz';

export function serializeQuizToMarkdown(quiz: Quiz): string {
  const lines: string[] = [
    '---',
    `title: ${quiz.title}`,
    ...(quiz.description ? [`description: ${quiz.description}`] : []),
    '---',
    '',
  ];

  for (const q of quiz.questions) {
    const tags: string[] = [];
    if (q.points !== 1) tags.push(`[points:${q.points}]`);
    if (q.type === 'matching') {
      tags.push(q.matchingMode === 'one-to-one' ? '[matching:single]' : '[matching:multiple]');
    } else if (q.type === 'ordering') {
      tags.push('[ordering]');
    } else if (q.type === 'matrix') {
      tags.push(q.matrixMode === 'single-per-row' ? '[matrix:single]' : '[matrix:multiple]');
    } else if (q.type === 'cloze') {
      tags.push('[cloze]');
    }

    lines.push(`## ${q.id}${tags.length > 0 ? ' ' + tags.join(' ') : ''}`);

    if (q.type === 'cloze') {
      const restored = q.prompt.replace(/\{\{(\w+)\}\}/g, (_, id: string) => {
        const blank = q.blanks[id];
        if (!blank) return `{{${id}}}`;
        const others = blank.options.filter((o) => o !== blank.correctOption);
        return `{=${[blank.correctOption, ...others].join(' | ')}}`;
      });
      lines.push(restored);
    } else {
      lines.push(q.prompt);
    }

    if (q.type === 'single') {
      for (const opt of q.options) {
        const mark = q.correctOptionIds.includes(opt.id) ? 'x' : ' ';
        const pin = opt.pinToBottom ? ' [pin]' : '';
        lines.push(`- (${mark}) ${opt.text}${pin}`);
      }
    } else if (q.type === 'multiple') {
      for (const opt of q.options) {
        const mark = q.correctOptionIds.includes(opt.id) ? 'x' : ' ';
        const pin = opt.pinToBottom ? ' [pin]' : '';
        lines.push(`- [${mark}] ${opt.text}${pin}`);
      }
    } else if (q.type === 'matching') {
      const rightMap = new Map(q.rightItems.map((r) => [r.id, r.text]));
      const usedRights = new Set<string>();
      for (const left of q.leftItems) {
        const targets = q.correctMatches[left.id] ?? [];
        targets.forEach((id) => usedRights.add(id));
        const names = targets.map((id) => rightMap.get(id) ?? id).join(' ; ');
        lines.push(`- ${left.text} => ${names}`);
      }
      for (const right of q.rightItems) {
        if (!usedRights.has(right.id)) {
          lines.push(`+ Distracteur => ${right.text}`);
        }
      }
    } else if (q.type === 'ordering') {
      const itemMap = new Map(q.items.map((i) => [i.id, i.text]));
      q.correctOrder.forEach((id, idx) => {
        lines.push(`${idx + 1}. ${itemMap.get(id) ?? id}`);
      });
    } else if (q.type === 'matrix') {
      lines.push(`| Colonnes: ${q.columns.map((c) => c.text).join(' | ')} |`);
      const colMap = new Map(q.columns.map((c) => [c.id, c.text]));
      for (const row of q.rows) {
        const cols = (q.correctMatrix[row.id] ?? []).map((id) => colMap.get(id) ?? id).join(' ; ');
        lines.push(`- ${row.text} => ${cols}`);
      }
    }

    if (q.explanation) {
      const expLines = q.explanation.split('\n');
      lines.push(`> Explication : ${expLines[0]}`);
      for (let i = 1; i < expLines.length; i += 1) {
        lines.push(`> ${expLines[i]}`);
      }
    }

    lines.push('');
  }

  return lines.join('\n').trim() + '\n';
}
