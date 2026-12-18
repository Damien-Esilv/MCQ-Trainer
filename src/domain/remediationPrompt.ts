import type { Question } from './models/quiz';

/**
 * Génère un prompt IA ciblé à partir des questions ratées d'une tentative
 * afin de créer un nouveau QCM de remédiation au format QCM Trainer Markdown.
 */
export function buildRemediationAiPrompt(quizTitle: string, missedQuestions: Question[]): string {
  const items = missedQuestions
    .slice(0, 20)
    .map((q, idx) => {
      const cleanPrompt = q.prompt.replace(/\s+/g, ' ').trim();
      const exp = q.explanation ? `\n   Explanation: ${q.explanation.replace(/\s+/g, ' ').trim()}` : '';
      return `${idx + 1}. [${q.type}] ${cleanPrompt}${exp}`;
    })
    .join('\n');

  return [
    `You are a pedagogy expert. Based on the missed questions below from "${quizTitle}", generate a NEW targeted remediation MCQ in **QCM Trainer Markdown** format that tests the exact same weak concepts from fresh angles (do not just copy the original wording).`,
    '',
    'RULES:',
    '- Wrap your ENTIRE response in a single 4-backtick code block (````markdown ... ````).',
    '- Start with YAML frontmatter (`title`, `description`, optional `tags`).',
    '- Use `## Q1`, `## Q2`, etc. Vary question types (`- (x)` single, `- [x]` multiple, `[ordering]`, `[matching:single]`, `[cloze]`).',
    '- End every question with `> Explication : ...` clarifying the underlying concept.',
    '',
    'MISSED CONCEPTS TO REINFORCE:',
    items,
  ].join('\n');
}
