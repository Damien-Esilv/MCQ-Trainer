import { getDb, type StoredMedia } from './db';

export async function saveMediaItem(item: StoredMedia): Promise<void> {
  const db = await getDb();
  await db.put('media', item);
}

export async function getMediaItem(id: string): Promise<StoredMedia | undefined> {
  const db = await getDb();
  return db.get('media', id);
}

export async function listMediaByQuiz(quizId: string): Promise<StoredMedia[]> {
  const db = await getDb();
  return db.getAllFromIndex('media', 'by-quizId', quizId);
}

export async function deleteMediaByQuiz(quizId: string): Promise<void> {
  const db = await getDb();
  const items = await db.getAllFromIndex('media', 'by-quizId', quizId);
  const tx = db.transaction('media', 'readwrite');
  for (const item of items) {
    await tx.store.delete(item.id);
  }
  await tx.done;
}
