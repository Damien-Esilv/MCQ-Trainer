import type { SessionState } from '../domain/engine/quizEngine';
import type { Attempt, Question, Quiz, SessionSettings, UserAnswer } from '../domain/models/quiz';
import { readCollection, writeCollection } from './tauriStore';

export interface SerializableSessionState {
  quizId: string;
  quizTitle: string;
  totalQuizQuestions: number;
  settings: SessionSettings;
  questions: Question[];
  currentIndex: number;
  answers: Record<string, UserAnswer>;
  flaggedIds: string[];
  revealedIds: string[];
  startedAt: number;
  finishedAttempt: Attempt | null;
}

export interface SessionDraft {
  quiz: Quiz;
  session: SerializableSessionState;
  remainingSeconds: number;
  savedAt: number;
}

export function serializeSessionState(state: SessionState): SerializableSessionState {
  return {
    ...state,
    flaggedIds: Array.from(state.flaggedIds),
    revealedIds: Array.from(state.revealedIds),
  };
}

export function hydrateSessionState(raw: SerializableSessionState): SessionState {
  return {
    ...raw,
    flaggedIds: new Set(raw.flaggedIds ?? []),
    revealedIds: new Set(raw.revealedIds ?? []),
  };
}

export async function loadSessionDraft(): Promise<SessionDraft | null> {
  const draft = await readCollection<SessionDraft | null>('session_draft');
  if (!draft || !draft.quiz || !draft.session || draft.session.finishedAttempt) {
    return null;
  }
  return draft;
}

export async function saveSessionDraft(draft: SessionDraft): Promise<void> {
  await writeCollection<SessionDraft | null>('session_draft', draft);
}

export async function clearSessionDraft(): Promise<void> {
  await writeCollection<SessionDraft | null>('session_draft', null);
}
