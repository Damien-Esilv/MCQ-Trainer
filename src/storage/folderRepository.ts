import type { Folder } from '../domain/models/quiz';
import { getDescendantFolderIds } from '../domain/folderTree';
import { generateId, getDb } from './db';

export async function listFolders(): Promise<Folder[]> {
  const db = await getDb();
  const all = await db.getAll('folders');
  return all.sort((a, b) => a.name.localeCompare(b.name));
}

export async function createFolder(
  name: string,
  parentId: string | null = null
): Promise<Folder> {
  const db = await getDb();
  const now = Date.now();
  const folder: Folder = {
    id: generateId('fld'),
    name: name.trim(),
    parentId,
    createdAt: now,
    updatedAt: now,
  };
  await db.put('folders', folder);
  return folder;
}

export async function renameFolder(id: string, name: string): Promise<Folder | undefined> {
  const db = await getDb();
  const existing = await db.get('folders', id);
  if (!existing) return undefined;
  const updated: Folder = {
    ...existing,
    name: name.trim(),
    updatedAt: Date.now(),
  };
  await db.put('folders', updated);
  return updated;
}

export async function updateFolder(
  id: string,
  patch: { name: string; parentId: string | null }
): Promise<Folder | undefined> {
  const db = await getDb();
  const all = await db.getAll('folders');
  const existing = all.find((f) => f.id === id);
  if (!existing) return undefined;

  let nextParent = patch.parentId;
  if (nextParent) {
    const descendants = getDescendantFolderIds(all, id);
    if (descendants.has(nextParent)) {
      nextParent = existing.parentId ?? null;
    }
  }

  const updated: Folder = {
    ...existing,
    name: patch.name.trim(),
    parentId: nextParent,
    updatedAt: Date.now(),
  };
  await db.put('folders', updated);
  return updated;
}

export async function deleteFolder(id: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['folders', 'quizzes'], 'readwrite');
  const folderStore = tx.objectStore('folders');
  const quizStore = tx.objectStore('quizzes');

  const targetFolder = await folderStore.get(id);
  const promotedParent = targetFolder?.parentId ?? null;

  const allFolders = await folderStore.getAll();
  for (const folder of allFolders) {
    if (folder.parentId === id) {
      await folderStore.put({
        ...folder,
        parentId: promotedParent,
        updatedAt: Date.now(),
      });
    }
  }

  const allQuizzes = await quizStore.getAll();
  for (const quiz of allQuizzes) {
    if (quiz.folderId === id) {
      await quizStore.put({ ...quiz, folderId: null, updatedAt: Date.now() });
    }
  }

  await folderStore.delete(id);
  await tx.done;
}
