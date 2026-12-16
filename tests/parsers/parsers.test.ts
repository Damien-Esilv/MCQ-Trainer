import { describe, expect, it } from 'vitest';
import { parseJsonQuiz, serializeQuizToJson } from '../../src/parsers/jsonParser';
import { parseMarkdownQuiz, serializeQuizToMarkdown } from '../../src/parsers/markdownParser';
import { detectTextFormat, parseQuizText } from '../../src/parsers/parserFactory';
import { importQuizFromZip } from '../../src/parsers/zipImporter';
import JSZip from 'jszip';

const FULL_JSON_SAMPLE = JSON.stringify({
  schemaVersion: '1.1',
  title: 'Architecture Logicielle, Algorithmique & Web',
  description: 'QCM complet',
  questions: [
    {
      id: 'q1',
      type: 'single',
      points: 1,
      prompt: 'Quel protocole chiffre HTTP ?',
      options: [
        { id: 'a', text: 'FTP' },
        { id: 'b', text: 'TLS / HTTPS' },
        { id: 'c', text: 'Aucune de ces réponses', pinToBottom: true },
      ],
      correctOptionIds: ['b'],
      explanation: 'HTTPS repose sur TLS.',
    },
    {
      id: 'q2',
      type: 'boolean',
      points: 1,
      prompt: 'TypeScript compile vers JavaScript.',
      options: [
        { id: 't', text: 'Vrai' },
        { id: 'f', text: 'Faux' },
      ],
      correctOptionIds: ['t'],
    },
    {
      id: 'q3',
      type: 'multiple',
      points: 1,
      prompt: 'Quels langages s’exécutent nativement sans runtime externe ?',
      options: [
        { id: 'a', text: 'Python' },
        { id: 'b', text: 'Java' },
      ],
      correctOptionIds: [],
      explanation: 'Aucune bonne réponse.',
    },
    {
      id: 'q4',
      type: 'matching',
      matchingMode: 'one-to-many',
      points: 2,
      prompt: 'Associez chaque fichier.',
      leftItems: [
        { id: 'l1', text: 'tokens.css' },
        { id: 'l2', text: 'i18n' },
      ],
      rightItems: [
        { id: 'r1', text: 'Couleurs' },
        { id: 'r2', text: 'Rayons' },
        { id: 'r3', text: 'Traductions' },
        { id: 'r4', text: 'Distracteur' },
      ],
      correctMatches: { l1: ['r1', 'r2'], l2: ['r3'] },
    },
    {
      id: 'q5',
      type: 'ordering',
      points: 2,
      prompt: 'Triez les jours.',
      items: [
        { id: 'i1', text: 'Lundi' },
        { id: 'i2', text: 'Mardi' },
        { id: 'i3', text: 'Mercredi' },
      ],
      correctOrder: ['i1', 'i2', 'i3'],
    },
    {
      id: 'q6',
      type: 'matrix',
      matrixMode: 'single-per-row',
      points: 2,
      prompt: 'Classez.',
      columns: [
        { id: 'c1', text: 'Vrai' },
        { id: 'c2', text: 'Faux' },
      ],
      rows: [
        { id: 'r1', text: 'IndexedDB fonctionne hors ligne.' },
        { id: 'r2', text: 'localStorage stocke des Blobs.' },
      ],
      correctMatrix: { r1: ['c1'], r2: ['c2'] },
    },
    {
      id: 'q7',
      type: 'cloze',
      points: 1,
      prompt: 'Couleurs dans {{1}} et textes dans {{2}}.',
      blanks: {
        '1': { options: ['tokens.css', 'main.tsx'], correctOption: 'tokens.css' },
        '2': { options: ['i18n', 'storage'], correctOption: 'i18n' },
      },
    },
  ],
});

const FULL_MARKDOWN_SAMPLE = `---
title: Architecture Logicielle & Web
description: QCM multi-formats
---

## Q1
Quel protocole sécurise HTTP ?
- ( ) FTP
- (x) TLS / HTTPS
- ( ) SMTP
- ( ) Aucune de ces réponses [pin]
> Explication : HTTPS repose sur HTTP encapsulé dans **TLS**.

## Q2 [points:2]
Quelles affirmations sont vraies concernant $O(\\log n)$ ?
\`\`\`ts
// Ceci ressemble à une ligne - ( ) mais est dans un bloc de code !
## Pas une question
\`\`\`
- [x] C'est la complexité de la recherche dichotomique.
- [ ] C'est plus lent que $O(n)$.
- [x] Double rarement quand $n$ double.
> Explication : $\\log_2(2n) = \\log_2(n) + 1$.

## Q3
Langages natifs sans compilation ?
- [ ] Python
- [ ] Java
- [ ] C#
> Explication : 0 bonne réponse.

## Q4 [matching:multiple] [points:2]
Associez chaque langage à ses paradigmes.
- Python => Orienté objet ; Impératif
- Haskell => Fonctionnel
+ Distracteur => Logique

## Q5 [ordering] [points:2]
Triez les jours.
1. Lundi
2. Mardi
3. Mercredi

## Q6 [matrix:single] [points:2]
Évaluez chaque affirmation.
| Colonnes: Vrai | Faux |
- IndexedDB fonctionne hors ligne. => Vrai
- Gradients autorisés. => Faux

## Q7 [cloze]
Dans ce projet, les couleurs sont dans {=tokens.css | global.css} et les textes dans {=i18n | storage}.
`;

describe('Parsers JSON, Markdown, ZIP & Factory', () => {
  it('parses all 6 question types + boolean alias from JSON', () => {
    const res = parseJsonQuiz(FULL_JSON_SAMPLE);
    expect(res.errors).toEqual([]);
    expect(res.quiz).toBeDefined();
    expect(res.quiz?.questions).toHaveLength(7);
    expect(res.quiz?.questions[1].type).toBe('single');
    expect(res.quiz?.questions[2].type).toBe('multiple');
    if (res.quiz?.questions[2].type === 'multiple') {
      expect(res.quiz.questions[2].correctOptionIds).toEqual([]);
    }
    expect(res.quiz?.questions[0].type).toBe('single');
    if (res.quiz?.questions[0].type === 'single') {
      expect(res.quiz.questions[0].options[2].pinToBottom).toBe(true);
    }
  });

  it('parses all 6 question types from Markdown and ignores headings/options inside code fences', () => {
    const res = parseMarkdownQuiz(FULL_MARKDOWN_SAMPLE);
    expect(res.errors).toEqual([]);
    expect(res.quiz?.title).toBe('Architecture Logicielle & Web');
    expect(res.quiz?.questions).toHaveLength(7);

    const [q1, q2, q3, q4, q5, q6, q7] = res.quiz!.questions;
    expect(q1.type).toBe('single');
    if (q1.type === 'single') {
      expect(q1.options[3].pinToBottom).toBe(true);
      expect(q1.correctOptionIds).toEqual(['o2']);
    }

    expect(q2.type).toBe('multiple');
    expect(q2.points).toBe(2);
    expect(q2.prompt).toContain('## Pas une question');

    expect(q3.type).toBe('multiple');
    if (q3.type === 'multiple') {
      expect(q3.correctOptionIds).toEqual([]);
    }

    expect(q4.type).toBe('matching');
    if (q4.type === 'matching') {
      expect(q4.matchingMode).toBe('one-to-many');
      expect(q4.rightItems.map((r) => r.text)).toContain('Logique');
      expect(q4.correctMatches['l1']).toHaveLength(2);
    }

    expect(q5.type).toBe('ordering');
    if (q5.type === 'ordering') {
      expect(q5.correctOrder).toEqual(['i1', 'i2', 'i3']);
    }

    expect(q6.type).toBe('matrix');
    if (q6.type === 'matrix') {
      expect(q6.matrixMode).toBe('single-per-row');
      expect(q6.columns).toHaveLength(2);
      expect(q6.correctMatrix['r1']).toEqual(['c1']);
      expect(q6.correctMatrix['r2']).toEqual(['c2']);
    }

    expect(q7.type).toBe('cloze');
    if (q7.type === 'cloze') {
      expect(q7.prompt).toContain('{{1}}');
      expect(q7.prompt).toContain('{{2}}');
      expect(q7.blanks['1'].correctOption).toBe('tokens.css');
      expect(q7.blanks['2'].correctOption).toBe('i18n');
    }
  });

  it('round-trips quiz through JSON and Markdown serializers', () => {
    const parsed = parseMarkdownQuiz(FULL_MARKDOWN_SAMPLE);
    expect(parsed.quiz).toBeDefined();
    const quizObj = {
      ...parsed.quiz!,
      id: 'id-1',
      folderId: null,
      createdAt: 1,
      updatedAt: 1,
    };

    const mdOut = serializeQuizToMarkdown(quizObj);
    const mdReparsed = parseMarkdownQuiz(mdOut);
    expect(mdReparsed.errors).toEqual([]);
    expect(mdReparsed.quiz?.questions).toHaveLength(7);

    const jsonOut = serializeQuizToJson(quizObj);
    const jsonReparsed = parseJsonQuiz(jsonOut);
    expect(jsonReparsed.errors).toEqual([]);
    expect(jsonReparsed.quiz?.questions).toHaveLength(7);
  });

  it('auto-detects JSON vs Markdown text format', () => {
    expect(detectTextFormat('  { "title": "A" }')).toBe('json');
    expect(detectTextFormat('---\ntitle: B\n---\n## Q1')).toBe('markdown');
    const res = parseQuizText(FULL_JSON_SAMPLE);
    expect(res.detectedFormat).toBe('json');
    expect(res.errors).toEqual([]);
  });

  it('reports exact line numbers on invalid Markdown and exact key paths on invalid JSON', () => {
    const badMd = `---
title: Test
---

## Q1 [unknownTag]
Question ?
- ( ) A
- ( ) B
`;
    const mdRes = parseMarkdownQuiz(badMd);
    expect(mdRes.errors.length).toBeGreaterThanOrEqual(2);
    expect(mdRes.errors.some((e) => e.line === 5)).toBe(true);

    const badJson = JSON.stringify({
      title: 'Test',
      questions: [
        {
          id: 'q1',
          type: 'single',
          prompt: 'Q?',
          options: [
            { id: 'a', text: 'A' },
            { id: 'b', text: 'B' },
          ],
          correctOptionIds: ['missing_id'],
        },
      ],
    });
    const jsonRes = parseJsonQuiz(badJson);
    expect(jsonRes.errors).toHaveLength(1);
    expect(jsonRes.errors[0].keyPath).toBe('questions[0]');
  });

  it('imports a ZIP archive containing Markdown and local images', async () => {
    const zip = new JSZip();
    zip.file(
      'course/quiz.md',
      `---
title: ZIP Quiz
---

## Q1
Observez ![TLS](./images/tls.png)
- (x) Correct
- ( ) Faux
`
    );
    zip.file('course/images/tls.png', new Uint8Array([137, 80, 78, 71]));
    const buffer = await zip.generateAsync({ type: 'uint8array' });

    const res = await importQuizFromZip(buffer);
    expect(res.errors).toEqual([]);
    expect(res.quiz?.title).toBe('ZIP Quiz');
    expect(res.media).toHaveLength(1);
    expect(res.media[0].relativeKeys).toContain('./images/tls.png');
    expect(res.media[0].relativeKeys).toContain('images/tls.png');
    expect(res.media[0].mimeType).toBe('image/png');
  });

  it('unwraps outer code fences and handles AI-rendered frontmatter and asterisk bullets', () => {
    const aiOutput = `\`\`\`markdown
---

### title: Final Exam: Artificial Intelligence Algorithms (MESIIN476025)
description: Complete 2025 AI Algorithms exam.

## Q1 [points:0.75]
In the Imitation Game, who are the participants?

* ( ) Mathematician and computer
* (x) A man, a woman, and an interrogator
* ( ) None of the above [pin]

> Explication : Turing describes three participants.

## Q2 [points:0.5]
Select all true statements:

* [ ] Breadth-first tree search
* [x] A* graph search with $h = 0$
* [ ] None of the above [pin]
\`\`\``;

    const mdRes = parseQuizText(aiOutput);
    expect(mdRes.detectedFormat).toBe('markdown');
    expect(mdRes.errors).toEqual([]);
    expect(mdRes.quiz?.title).toBe('Final Exam: Artificial Intelligence Algorithms (MESIIN476025)');
    expect(mdRes.quiz?.description).toBe('Complete 2025 AI Algorithms exam.');
    expect(mdRes.quiz?.questions).toHaveLength(2);
    expect(mdRes.quiz?.questions[0].points).toBe(0.75);

    const fencedJson = `\`\`\`json\n${FULL_JSON_SAMPLE}\n\`\`\``;
    const jsonRes = parseQuizText(fencedJson);
    expect(jsonRes.detectedFormat).toBe('json');
    expect(jsonRes.errors).toEqual([]);
    expect(jsonRes.quiz?.questions).toHaveLength(7);

    const fourBacktickMd = `\`\`\`\`markdown
---
title: Nested Fence Test
description: 4 backticks around 3-backtick code block
---

## Q1
Examine:
\`\`\`ts
const x = 1;
\`\`\`
- (x) Valid
- ( ) Invalid
\`\`\`\``;
    const fourRes = parseQuizText(fourBacktickMd);
    expect(fourRes.errors).toEqual([]);
    expect(fourRes.quiz?.questions).toHaveLength(1);
    expect(fourRes.quiz?.questions[0].prompt).toContain('const x = 1;');
  });

  it('parses cloze blanks containing nested LaTeX braces and pipes inside math spans', () => {
    const mathClozeMd = `---
title: Probability Cloze Math
---

## Q1 [cloze] [points:1.5]
For $X \\sim \\mathcal{P}(\\lambda)$, the characteristic function is $\\varphi_X(t) =$ {=$\\exp(-\\lambda(1 - e^{it}))$ | $\\exp(\\lambda(1 - e^{it}))$ | $\\frac{\\lambda}{\\lambda - it}$}, and conditionally {=$\\mathbb{P}(A|B)$ | $|x|$ | $\\frac{\\lambda^2}{\\lambda^2 + t^2}$}, which is {=real-valued and even | purely imaginary}.
> Explication : Nested braces like $e^{it}$ and pipes inside $A|B$ or $|x|$ must not split or truncate cloze blanks.
`;
    const res = parseMarkdownQuiz(mathClozeMd);
    expect(res.errors).toEqual([]);
    expect(res.quiz?.questions).toHaveLength(1);
    const q = res.quiz!.questions[0];
    expect(q.type).toBe('cloze');
    if (q.type !== 'cloze') return;

    expect(q.prompt).toContain('{{1}}');
    expect(q.prompt).toContain('{{2}}');
    expect(q.prompt).toContain('{{3}}');
    expect(q.blanks['1'].options).toEqual([
      '$\\exp(-\\lambda(1 - e^{it}))$',
      '$\\exp(\\lambda(1 - e^{it}))$',
      '$\\frac{\\lambda}{\\lambda - it}$',
    ]);
    expect(q.blanks['1'].correctOption).toBe('$\\exp(-\\lambda(1 - e^{it}))$');
    expect(q.blanks['2'].options).toEqual([
      '$\\mathbb{P}(A|B)$',
      '$|x|$',
      '$\\frac{\\lambda^2}{\\lambda^2 + t^2}$',
    ]);
    expect(q.blanks['2'].correctOption).toBe('$\\mathbb{P}(A|B)$');
    expect(q.blanks['3'].options).toEqual(['real-valued and even', 'purely imaginary']);
  });

  it('reports invalid cloze options with double-brace placeholder formatting', () => {
    const badClozeMd = `---
title: Bad Cloze
---

## Q1 [cloze]
Incomplete blank {=onlyOneOption}.
`;
    const res = parseMarkdownQuiz(badClozeMd);
    expect(res.errors).toHaveLength(1);
    expect(res.errors[0].message).toContain('{{1}}');
    expect(res.errors[0].message).not.toContain('{{{{1}}}}');
  });
});
