import type { Quiz } from '../domain/models/quiz';
import { generateId } from './tauriStore';
import { createFolder, listFolders, renameFolder } from './folderRepository';
import { getPreference, setPreference } from './preferencesRepository';
import { listQuizzes, saveQuiz } from './quizRepository';

const SEEDED_KEY = 'demoSeededV2';
const LEGACY_FOLDER_NAME = 'Démo · Architecture & Algorithmique';
const LEGACY_QUIZ_TITLE = 'Démo complète — Architecture Logicielle, Algorithmique & Web';

const DEMO_DIAGRAM_SVG = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="140" viewBox="0 0 460 140" fill="none">
    <rect width="460" height="140" rx="16" fill="#F8F8F8" stroke="#A1A6B4" stroke-width="2"/>
    <rect x="24" y="42" width="110" height="56" rx="12" fill="#FFFFFF" stroke="#000100" stroke-width="2"/>
    <text x="79" y="75" font-family="sans-serif" font-size="14" font-weight="700" fill="#000100" text-anchor="middle">Client</text>
    <rect x="175" y="42" width="110" height="56" rx="12" fill="#B4D2E7" stroke="#000100" stroke-width="2"/>
    <text x="230" y="75" font-family="sans-serif" font-size="14" font-weight="700" fill="#000100" text-anchor="middle">TLS 1.3</text>
    <rect x="326" y="42" width="110" height="56" rx="12" fill="#FFFFFF" stroke="#000100" stroke-width="2"/>
    <text x="381" y="75" font-family="sans-serif" font-size="14" font-weight="700" fill="#000100" text-anchor="middle">Server</text>
    <path d="M134 70H173" stroke="#000100" stroke-width="2.5"/>
    <path d="M285 70H324" stroke="#000100" stroke-width="2.5"/>
  </svg>`
);

function buildEnglishDemoQuestions(): Quiz['questions'] {
  return [
    {
      id: 'Q1',
      type: 'single',
      points: 1,
      prompt: `Which protocol encrypts HTTP traffic (click the diagram to zoom)?\n\n![TLS Architecture](data:image/svg+xml;charset=utf-8,${DEMO_DIAGRAM_SVG})`,
      options: [
        { id: 'a', text: 'FTP' },
        { id: 'b', text: 'TLS / HTTPS' },
        { id: 'c', text: 'SMTP' },
        { id: 'd', text: 'None of the above', pinToBottom: true },
      ],
      correctOptionIds: ['b'],
      explanation:
        'HTTPS wraps HTTP inside a **TLS** (Transport Layer Security) encryption layer.',
    },
    {
      id: 'Q2',
      type: 'multiple',
      points: 2,
      prompt:
        'Which statements about algorithmic complexity are true?\n\n```ts\nfunction binarySearch(arr: number[], target: number): number {\n  let left = 0, right = arr.length - 1;\n  while (left <= right) {\n    const mid = (left + right) >> 1;\n    if (arr[mid] === target) return mid;\n    if (arr[mid] < target) left = mid + 1;\n    else right = mid - 1;\n  }\n  return -1;\n}\n```',
      options: [
        { id: 'a', text: 'Hash table lookup: $O(1)$ on average.' },
        { id: 'b', text: 'Merge Sort: $O(n^2)$ in all cases.' },
        { id: 'c', text: 'Binary search on a sorted array: $O(\\log n)$.' },
      ],
      correctOptionIds: ['a', 'c'],
      explanation:
        'Merge Sort runs in $O(n \\log n)$ in the worst case, while binary search halves the search space at each step: $\\log_2(n)$.',
    },
    {
      id: 'Q3',
      type: 'multiple',
      points: 1,
      prompt:
        'Which of these languages run natively in a browser without compilation or an external runtime?',
      options: [
        { id: 'a', text: 'Python' },
        { id: 'b', text: 'Java' },
        { id: 'c', text: 'C#' },
      ],
      correctOptionIds: [],
      explanation:
        'None of the listed options apply: validate without selecting any option (only JavaScript / WebAssembly run natively).',
    },
    {
      id: 'Q4',
      type: 'matching',
      matchingMode: 'one-to-many',
      points: 2,
      prompt: 'Match each file or layer to its role(s) in MCQ Trainer.',
      leftItems: [
        { id: 'l1', text: 'tokens.css' },
        { id: 'l2', text: 'i18n' },
        { id: 'l3', text: 'IndexedDB' },
      ],
      rightItems: [
        { id: 'r1', text: 'Color palette' },
        { id: 'r2', text: 'Border radii' },
        { id: 'r3', text: 'UI translations' },
        { id: 'r4', text: 'Offline local persistence' },
        { id: 'r5', text: 'Remote cloud deployment' },
      ],
      correctMatches: {
        l1: ['r1', 'r2'],
        l2: ['r3'],
        l3: ['r4'],
      },
      explanation:
        '`Remote cloud deployment` is an unmatched distractor: the app runs 100% locally.',
    },
    {
      id: 'Q5',
      type: 'ordering',
      points: 2,
      prompt: 'Order the days of the week from first to last (Monday at the top).',
      items: [
        { id: 'i1', text: 'Monday' },
        { id: 'i2', text: 'Tuesday' },
        { id: 'i3', text: 'Wednesday' },
        { id: 'i4', text: 'Thursday' },
      ],
      correctOrder: ['i1', 'i2', 'i3', 'i4'],
      explanation: 'Standard chronological order starts with **Monday** through **Thursday**.',
    },
    {
      id: 'Q6',
      type: 'matrix',
      matrixMode: 'single-per-row',
      points: 2,
      prompt: 'Evaluate each technical statement.',
      columns: [
        { id: 'c1', text: 'True' },
        { id: 'c2', text: 'False' },
      ],
      rows: [
        { id: 'r1', text: 'IndexedDB can store binary Blobs offline.' },
        { id: 'r2', text: 'CSS gradients are allowed in this design system.' },
      ],
      correctMatrix: {
        r1: ['c1'],
        r2: ['c2'],
      },
      explanation:
        'IndexedDB natively stores objects and Blobs offline; this design system strictly forbids gradients.',
    },
    {
      id: 'Q7',
      type: 'cloze',
      points: 1,
      prompt:
        'In CSS, global colors are centralized in {{1}} and mathematical formulas are rendered using {{2}}.',
      blanks: {
        '1': {
          options: ['tokens.css', 'main.tsx', 'index.html'],
          correctOption: 'tokens.css',
        },
        '2': {
          options: ['KaTeX', 'Bootstrap', 'jQuery'],
          correctOption: 'KaTeX',
        },
      },
      explanation:
        'Strict separation centralizes design tokens in `tokens.css` and renders LaTeX formulas with `KaTeX`.',
    },
  ];
}

export async function ensureDemoQuizSeeded(): Promise<void> {
  const alreadySeeded = await getPreference<boolean>(SEEDED_KEY);
  if (alreadySeeded) return;

  const existingFolders = await listFolders();
  const legacyFolder = existingFolders.find((f) => f.name === LEGACY_FOLDER_NAME);
  if (legacyFolder) {
    await renameFolder(legacyFolder.id, 'Demo');
  }

  const existingQuizzes = await listQuizzes();
  const legacyQuiz = existingQuizzes.find((q) => q.title === LEGACY_QUIZ_TITLE);
  if (legacyQuiz) {
    await saveQuiz({
      ...legacyQuiz,
      title: 'Full Demo — Software Architecture, Algorithms & Web',
      description:
        'Demo MCQ covering all 6 question formats (single, multiple with 0 answers, matching, ordering, matrix, cloze), code, LaTeX, and image zoom.',
      questions: buildEnglishDemoQuestions(),
      updatedAt: Date.now(),
    });
    await setPreference(SEEDED_KEY, true);
    return;
  }

  if (existingQuizzes.length > 0) {
    await setPreference(SEEDED_KEY, true);
    return;
  }

  const demoFolder =
    existingFolders.find((f) => f.name === 'Demo') ?? (await createFolder('Demo'));

  const now = Date.now();
  const demoQuiz: Quiz = {
    id: generateId('qcm'),
    schemaVersion: '1.1',
    title: 'Full Demo — Software Architecture, Algorithms & Web',
    description:
      'Demo MCQ covering all 6 question formats (single, multiple with 0 answers, matching, ordering, matrix, cloze), code, LaTeX, and image zoom.',
    folderId: demoFolder.id,
    defaultSettings: {
      cardinalityMode: 'per-question',
      shuffleQuestions: false,
      shuffleOptions: true,
      negativeMarking: {
        enabled: true,
        correctPoints: 1,
        wrongPenalty: 0.5,
        unansweredPenalty: 0,
        multiChoiceStrategy: 'proportional',
        floorPerQuestionAtZero: true,
        floorTotalAtZero: true,
      },
    },
    questions: buildEnglishDemoQuestions(),
    createdAt: now,
    updatedAt: now,
  };

  await saveQuiz(demoQuiz);
  await setPreference(SEEDED_KEY, true);
}
