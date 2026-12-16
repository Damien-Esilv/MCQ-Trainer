import JSZip from 'jszip';
import type { Attempt, Folder, Quiz } from '../domain/models/quiz';
import {
  listStoredQuizzes,
  readCollection,
  saveStoredQuiz,
  writeCollection,
} from './tauriStore';
import { listAllMedia, saveMediaItem } from './mediaRepository';
import { listAllPreferences } from './preferencesRepository';

interface BackupPayload {
  version: '1.0';
  exportedAt: number;
  folders: Folder[];
  quizzes: Quiz[];
  attempts: Attempt[];
  preferences: Record<string, unknown>;
  mediaMeta: Array<{
    id: string;
    quizId: string;
    mimeType: string;
    filename: string;
    archivePath: string;
  }>;
}

export async function exportGlobalBackupZip(): Promise<Blob> {
  const [folders, quizzes, attempts, mediaItems, preferences] = await Promise.all([
    readCollection<Folder[]>('folders'),
    listStoredQuizzes(),
    readCollection<Attempt[]>('attempts'),
    listAllMedia(),
    listAllPreferences(),
  ]);

  const zip = new JSZip();
  const mediaMeta: BackupPayload['mediaMeta'] = [];

  for (const m of mediaItems) {
    const archivePath = `media/${m.id}`;
    zip.file(archivePath, m.blob);
    mediaMeta.push({
      id: m.id,
      quizId: m.quizId,
      mimeType: m.mimeType,
      filename: m.filename,
      archivePath,
    });
  }

  const payload: BackupPayload = {
    version: '1.0',
    exportedAt: Date.now(),
    folders,
    quizzes,
    attempts,
    preferences,
    mediaMeta,
  };

  zip.file('backup.json', JSON.stringify(payload, null, 2));
  return zip.generateAsync({ type: 'blob' });
}

export async function importGlobalBackup(
  file: File
): Promise<{ quizzes: number; folders: number }> {
  let payload: BackupPayload;
  let zip: JSZip | null = null;

  if (file.name.toLowerCase().endsWith('.json')) {
    const text = await file.text();
    payload = JSON.parse(text) as BackupPayload;
  } else {
    const buf = await file.arrayBuffer();
    zip = await JSZip.loadAsync(buf);
    const jsonEntry = zip.file('backup.json');
    if (!jsonEntry) {
      throw new Error('backup.json missing in archive');
    }
    const text = await jsonEntry.async('string');
    payload = JSON.parse(text) as BackupPayload;
  }

  if (!Array.isArray(payload.quizzes) || !Array.isArray(payload.folders)) {
    throw new Error('Invalid backup structure');
  }

  const [existingFolders, existingAttempts, existingPrefs] = await Promise.all([
    readCollection<Folder[]>('folders'),
    readCollection<Attempt[]>('attempts'),
    listAllPreferences(),
  ]);

  const folderMap = new Map(existingFolders.map((f) => [f.id, f]));
  for (const folder of payload.folders) folderMap.set(folder.id, folder);
  await writeCollection('folders', Array.from(folderMap.values()));

  await Promise.all(payload.quizzes.map((quiz) => saveStoredQuiz(quiz)));

  if (Array.isArray(payload.attempts)) {
    const attemptMap = new Map(existingAttempts.map((a) => [a.id, a]));
    for (const attempt of payload.attempts) attemptMap.set(attempt.id, attempt);
    await writeCollection('attempts', Array.from(attemptMap.values()));
  }

  if (zip && Array.isArray(payload.mediaMeta)) {
    for (const meta of payload.mediaMeta) {
      const entry = zip.file(meta.archivePath);
      if (!entry) continue;
      const bytes = await entry.async('uint8array');
      await saveMediaItem({
        id: meta.id,
        quizId: meta.quizId,
        mimeType: meta.mimeType,
        filename: meta.filename,
        blob: new Blob([new Uint8Array(bytes)], { type: meta.mimeType }),
      });
    }
  }

  if (payload.preferences && typeof payload.preferences === 'object') {
    await writeCollection('preferences', {
      ...existingPrefs,
      ...payload.preferences,
    });
  }

  return {
    quizzes: payload.quizzes.length,
    folders: payload.folders.length,
  };
}
