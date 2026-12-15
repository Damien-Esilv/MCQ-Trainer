import type { SessionSettings } from '../domain/models/quiz';

export const DEFAULT_NEGATIVE_MARKING = {
  enabled: false,
  correctPoints: 1,
  wrongPenalty: 0.5,
  unansweredPenalty: 0,
  multiChoiceStrategy: 'proportional' as const,
  floorPerQuestionAtZero: true,
  floorTotalAtZero: true,
};

export const DEFAULT_SESSION_SETTINGS: SessionSettings = {
  cardinalityMode: 'per-question',
  correctionMode: 'training',
  timerMode: 'none',
  globalTimerMinutes: 20,
  globalTimerAction: 'auto-submit',
  perQuestionTimerSeconds: 45,
  timerVisualAlerts: false,
  shuffleQuestions: false,
  questionLimit: null,
  shuffleOptions: true,
  negativeMarking: { ...DEFAULT_NEGATIVE_MARKING },
};

export const KEYBOARD_SHORTCUTS = {
  optionKeys: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
  validateOrNext: 'Enter',
  toggleFlag: 'f',
  prevQuestion: 'ArrowLeft',
  nextQuestion: 'ArrowRight',
  moveItemUp: 'ArrowUp',
  moveItemDown: 'ArrowDown',
} as const;
