import type { Folder } from '../domain/models/quiz';
import { getDescendantFolderIds } from '../domain/folderTree';
import {
  generateId,
  listStoredQuizzes,
  readCollection,
  saveStoredQuiz,
  writeCollection,
} from './tauriStore';

export async function listFolders(): Promise<Folder[]> {
  const all = await readCollection<Folder[]>('folders');
  return all.sort((a, b) => a.name.localeCompare(b.name));
}

export async function createFolder(
  name: string,
  parentId: string | null = null
): Promise<Folder> {
  const all = await readCollection<Folder[]>('folders');
  const now = Date.now();
  const folder: Folder = {
    id: generateId('fld'),
    name: name.trim(),
    parentId,
    createdAt: now,
    updatedAt: now,
  };
  await writeCollection('folders', [...all, folder]);
  return folder;
}

export async function renameFolder(id: string, name: string): Promise<Folder | undefined> {
  const all = await readCollection<Folder[]>('folders');
  const idx = all.findIndex((f) => f.id === id);
  if (idx === -1) return undefined;
  const updated: Folder = {
    ...all[idx],
    name: name.trim(),
    updatedAt: Date.now(),
  };
  all[idx] = updated;
  await writeCollection('folders', all);
  return updated;
}

export async function updateFolder(
  id: string,
  patch: { name: string; parentId: string | null }
): Promise<Folder | undefined> {
  const all = await readCollection<Folder[]>('folders');
  const idx = all.findIndex((f) => f.id === id);
  if (idx === -1) return undefined;
  const existing = all[idx];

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
  all[idx] = updated;
  await writeCollection('folders', all);
  return updated;
}

export async function deleteFolder(id: string): Promise<void> {
  const allFolders = await readCollection<Folder[]>('folders');
  const targetFolder = allFolders.find((f) => f.id === id);
  const promotedParent = targetFolder?.parentId ?? null;
  const now = Date.now();

  const nextFolders = allFolders
    .filter((f) => f.id !== id)
    .map((folder) =>
      folder.parentId === id
        ? { ...folder, parentId: promotedParent, updatedAt: now }
        : folder
    );
  await writeCollection('folders', nextFolders);

  const allQuizzes = await listStoredQuizzes();
  await Promise.all(
    allQuizzes
      .filter((quiz) => quiz.folderId === id)
      .map((quiz) => saveStoredQuiz({ ...quiz, folderId: null, updatedAt: now }))
  );
}
