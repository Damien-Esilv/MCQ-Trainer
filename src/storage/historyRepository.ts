import type { Attempt } from '../domain/models/quiz';
import { getDb } from './db';

export async function listAttemptsByQuiz(quizId: string): Promise<Attempt[]> {
  const db = await getDb();
  const items = await db.getAllFromIndex('attempts', 'by-quizId', quizId);
  return items.sort((a, b) => a.createdAt - b.createdAt);
}

export async function listAllAttempts(): Promise<Attempt[]> {
  const db = await getDb();
  const items = await db.getAll('attempts');
  return items.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveAttempt(attempt: Attempt): Promise<void> {
  const db = await getDb();
  await db.put('attempts', attempt);
}

export async function clearHistoryForQuiz(quizId: string): Promise<void> {
  const db = await getDb();
  const items = await db.getAllFromIndex('attempts', 'by-quizId', quizId);
  const tx = db.transaction('attempts', 'readwrite');
  for (const item of items) {
    await tx.store.delete(item.id);
  }
  await tx.done;
}
