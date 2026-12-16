import type { Folder } from '../domain/models/quiz';
import {
  deleteStoredMediaFiles,
  deleteStoredQuiz,
  readCollection,
  saveStoredMediaMetaBatch,
  saveStoredQuiz,
  writeCollection,
  type TrashedQuiz,
} from './tauriStore';
import { clearHistoryForQuiz, saveAttempt } from './historyRepository';
import { deleteMediaByQuiz, listMediaMetaByQuiz } from './mediaRepository';
import { listAttemptsByQuiz } from './historyRepository';
import { getQuiz } from './quizRepository';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export async function purgeExpiredTrash(now = Date.now()): Promise<void> {
  const items = await readCollection<TrashedQuiz[]>('trash');
  const expired = items.filter((item) => item.expiresAt <= now);
  if (expired.length === 0) return;

  const expiredMediaIds = expired.flatMap((item) => item.mediaItems.map((m) => m.id));
  await deleteStoredMediaFiles(expiredMediaIds);

  const remaining = items.filter((item) => item.expiresAt > now);
  await writeCollection('trash', remaining);
}

export async function listTrashItems(): Promise<TrashedQuiz[]> {
  await purgeExpiredTrash();
  const all = await readCollection<TrashedQuiz[]>('trash');
  return all.sort((a, b) => b.deletedAt - a.deletedAt);
}

export async function moveQuizToTrash(quizId: string): Promise<TrashedQuiz | undefined> {
  const quiz = await getQuiz(quizId);
  if (!quiz) return undefined;

  const [attempts, mediaItems] = await Promise.all([
    listAttemptsByQuiz(quizId),
    listMediaMetaByQuiz(quizId),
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

  const existingTrash = await readCollection<TrashedQuiz[]>('trash');
  const nextTrash = existingTrash.filter((t) => t.id !== quizId);
  nextTrash.push(trashed);

  await writeCollection('trash', nextTrash);
  await deleteMediaByQuiz(quizId, false);
  await clearHistoryForQuiz(quizId);
  await deleteStoredQuiz(quizId);

  return trashed;
}

export async function restoreFromTrash(trashId: string): Promise<void> {
  const trash = await readCollection<TrashedQuiz[]>('trash');
  const item = trash.find((t) => t.id === trashId);
  if (!item) return;

  const folders = await readCollection<Folder[]>('folders');
  const folderExists = item.quiz.folderId
    ? folders.some((f) => f.id === item.quiz.folderId)
    : false;

  const restoredQuiz = {
    ...item.quiz,
    folderId: folderExists ? item.quiz.folderId : null,
    updatedAt: Date.now(),
  };

  await saveStoredQuiz(restoredQuiz);
  for (const att of item.attempts) {
    await saveAttempt(att);
  }
  if (item.mediaItems.length > 0) {
    await saveStoredMediaMetaBatch(item.mediaItems);
  }
  await writeCollection(
    'trash',
    trash.filter((t) => t.id !== trashId)
  );
}

export async function deleteTrashItemForever(trashId: string): Promise<void> {
  const trash = await readCollection<TrashedQuiz[]>('trash');
  const target = trash.find((t) => t.id === trashId);
  if (target) {
    await deleteStoredMediaFiles(target.mediaItems.map((m) => m.id));
  }
  await writeCollection(
    'trash',
    trash.filter((t) => t.id !== trashId)
  );
}

export async function emptyTrash(): Promise<void> {
  const trash = await readCollection<TrashedQuiz[]>('trash');
  const allMediaIds = trash.flatMap((t) => t.mediaItems.map((m) => m.id));
  await deleteStoredMediaFiles(allMediaIds);
  await writeCollection<TrashedQuiz[]>('trash', []);
}
