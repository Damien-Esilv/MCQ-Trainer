import type { Attempt } from '../domain/models/quiz';
import { readCollection, writeCollection } from './tauriStore';

export async function listAttemptsByQuiz(quizId: string): Promise<Attempt[]> {
  const items = await readCollection<Attempt[]>('attempts');
  return items
    .filter((item) => item.quizId === quizId)
    .sort((a, b) => a.createdAt - b.createdAt);
}

export async function listAllAttempts(): Promise<Attempt[]> {
  const items = await readCollection<Attempt[]>('attempts');
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveAttempt(attempt: Attempt): Promise<void> {
  const items = await readCollection<Attempt[]>('attempts');
  const next = items.filter((item) => item.id !== attempt.id);
  next.push(attempt);
  await writeCollection('attempts', next);
}

export async function clearHistoryForQuiz(quizId: string): Promise<void> {
  const items = await readCollection<Attempt[]>('attempts');
  const next = items.filter((item) => item.quizId !== quizId);
  if (next.length !== items.length) {
    await writeCollection('attempts', next);
  }
}
