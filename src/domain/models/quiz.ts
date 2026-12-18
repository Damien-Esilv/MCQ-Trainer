export type QuestionType =
  | 'single'
  | 'multiple'
  | 'matching'
  | 'ordering'
  | 'matrix'
  | 'cloze';

export interface QuestionOption {
  id: string;
  text: string;
  pinToBottom?: boolean;
}

export interface LabeledItem {
  id: string;
  text: string;
}

export interface BaseQuestion {
  id: string;
  type: QuestionType;
  points: number;
  prompt: string;
  explanation?: string;
}

export interface SingleQuestion extends BaseQuestion {
  type: 'single';
  options: QuestionOption[];
  correctOptionIds: [string];
}

export interface MultipleQuestion extends BaseQuestion {
  type: 'multiple';
  options: QuestionOption[];
  correctOptionIds: string[];
}

export interface MatchingQuestion extends BaseQuestion {
  type: 'matching';
  matchingMode: 'one-to-one' | 'one-to-many';
  leftItems: LabeledItem[];
  rightItems: LabeledItem[];
  correctMatches: Record<string, string[]>;
}

export interface OrderingQuestion extends BaseQuestion {
  type: 'ordering';
  items: LabeledItem[];
  correctOrder: string[];
}

export interface MatrixQuestion extends BaseQuestion {
  type: 'matrix';
  matrixMode: 'single-per-row' | 'multiple-per-row';
  columns: LabeledItem[];
  rows: LabeledItem[];
  correctMatrix: Record<string, string[]>;
}

export interface ClozeBlank {
  options: string[];
  correctOption: string;
}

export interface ClozeQuestion extends BaseQuestion {
  type: 'cloze';
  blanks: Record<string, ClozeBlank>;
}

export type Question =
  | SingleQuestion
  | MultipleQuestion
  | MatchingQuestion
  | OrderingQuestion
  | MatrixQuestion
  | ClozeQuestion;

export type CardinalityMode = 'per-question' | 'force-multiple' | 'force-single';
export type CorrectionMode = 'training' | 'exam';
export type TimerMode = 'none' | 'global' | 'per-question';
export type MultiChoiceStrategy = 'all-or-nothing' | 'proportional';

export interface NegativeMarkingSettings {
  enabled: boolean;
  correctPoints: number;
  wrongPenalty: number;
  unansweredPenalty: number;
  multiChoiceStrategy: MultiChoiceStrategy;
  floorPerQuestionAtZero: boolean;
  floorTotalAtZero: boolean;
}

export interface SessionSettings {
  cardinalityMode: CardinalityMode;
  correctionMode: CorrectionMode;
  timerMode: TimerMode;
  globalTimerMinutes: number;
  globalTimerAction: 'auto-submit' | 'visual-alert';
  perQuestionTimerSeconds: number;
  timerVisualAlerts?: boolean;
  shuffleQuestions: boolean;
  questionLimit: number | null;
  shuffleOptions: boolean;
  negativeMarking: NegativeMarkingSettings;
}

export interface Quiz {
  id: string;
  schemaVersion: string;
  title: string;
  description: string;
  folderId: string | null;
  tags?: string[];
  isFavorite?: boolean;
  defaultSettings?: Partial<SessionSettings>;
  questions: Question[];
  mediaMap?: Record<string, string>;
  createdAt: number;
  updatedAt: number;
}

export type ThemePreference = 'auto' | 'light' | 'dark';

export interface Folder {
  id: string;
  name: string;
  parentId?: string | null;
  createdAt: number;
  updatedAt: number;
}

export type UserAnswer =
  | { type: 'choice'; selectedOptionIds: string[]; explicitEmpty?: boolean }
  | { type: 'matching'; matches: Record<string, string[]> }
  | { type: 'ordering'; orderedIds: string[] }
  | { type: 'matrix'; selections: Record<string, string[]> }
  | { type: 'cloze'; values: Record<string, string> };

export type QuestionOutcome = 'correct' | 'partial' | 'wrong' | 'unanswered';

export interface QuestionEvaluation {
  questionId: string;
  outcome: QuestionOutcome;
  earnedPoints: number;
  maxPoints: number;
  isCorrect: boolean;
}

export interface AttemptCounts {
  correct: number;
  partial: number;
  wrong: number;
  unanswered: number;
}

export interface Attempt {
  id: string;
  quizId: string;
  quizTitle: string;
  createdAt: number;
  durationSeconds: number;
  correctionMode: CorrectionMode;
  cardinalityMode?: CardinalityMode;
  rawScore: number;
  maxScore: number;
  percentage: number;
  counts: AttemptCounts;
  evaluations: QuestionEvaluation[];
  questionIds: string[];
  totalQuizQuestions?: number;
  flaggedQuestionIds?: string[];
  answers: Record<string, UserAnswer>;
}

export interface ValidationIssue {
  line?: number;
  keyPath?: string;
  message: string;
}

export interface ParseResult {
  quiz?: Omit<Quiz, 'id' | 'folderId' | 'createdAt' | 'updatedAt'>;
  errors: ValidationIssue[];
}
