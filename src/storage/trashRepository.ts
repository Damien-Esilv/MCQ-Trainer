import { getDb, type TrashedQuiz } from './db';
import { listAttemptsByQuiz, clearHistoryForQuiz } from './historyRepository';
import { listMediaByQuiz, deleteMediaByQuiz } from './mediaRepository';
import { getQuiz } from './quizRepository';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export async function purgeExpiredTrash(now = Date.now()): Promise<void> {
  const db = await getDb();
  const items = await db.getAll('trash');
  const expired = items.filter((item) => item.expiresAt <= now);
  if (expired.length === 0) return;

  const tx = db.transaction('trash', 'readwrite');
  for (const item of expired) {
    await tx.store.delete(item.id);
  }
  await tx.done;
}

export async function listTrashItems(): Promise<TrashedQuiz[]> {
  await purgeExpiredTrash();
  const db = await getDb();
  const all = await db.getAll('trash');
  return all.sort((a, b) => b.deletedAt - a.deletedAt);
}

export async function moveQuizToTrash(quizId: string): Promise<TrashedQuiz | undefined> {
  const quiz = await getQuiz(quizId);
  if (!quiz) return undefined;

  const [attempts, mediaItems] = await Promise.all([
    listAttemptsByQuiz(quizId),
    listMediaByQuiz(quizId),
  ]);

  const now = Date.now();
  const trashed: TrashedQuiz = {
    id: quizId,
    quiz,
    attempts,
    mediaItems,
    deletedAt: now,
    expiresAt: now + THIRTY_DAYS_MS,
  };

  const db = await getDb();
  await db.put('trash', trashed);
  await deleteMediaByQuiz(quizId);
  await clearHistoryForQuiz(quizId);
  await db.delete('quizzes', quizId);

  return trashed;
}

export async function restoreFromTrash(trashId: string): Promise<void> {
  const db = await getDb();
  const item = await db.get('trash', trashId);
  if (!item) return;

  const folderExists = item.quiz.folderId
    ? Boolean(await db.get('folders', item.quiz.folderId))
    : false;

  const restoredQuiz = {
    ...item.quiz,
    folderId: folderExists ? item.quiz.folderId : null,
    updatedAt: Date.now(),
  };

  const tx = db.transaction(['quizzes', 'attempts', 'media', 'trash'], 'readwrite');
  await tx.objectStore('quizzes').put(restoredQuiz);
  for (const att of item.attempts) {
    await tx.objectStore('attempts').put(att);
  }
  for (const media of item.mediaItems) {
    await tx.objectStore('media').put(media);
  }
  await tx.objectStore('trash').delete(trashId);
  await tx.done;
}

export async function deleteTrashItemForever(trashId: string): Promise<void> {
  const db = await getDb();
  await db.delete('trash', trashId);
}

export async function emptyTrash(): Promise<void> {
  const db = await getDb();
  await db.clear('trash');
}
