import JSZip from 'jszip';
import type { Attempt, Folder, Quiz } from '../domain/models/quiz';
import { getDb, type StoredMedia } from './db';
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
  const db = await getDb();
  const [folders, quizzes, attempts, mediaItems, preferences] = await Promise.all([
    db.getAll('folders'),
    db.getAll('quizzes'),
    db.getAll('attempts'),
    db.getAll('media'),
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

  const db = await getDb();
  const mediaRecords: StoredMedia[] = [];

  if (zip && Array.isArray(payload.mediaMeta)) {
    for (const meta of payload.mediaMeta) {
      const entry = zip.file(meta.archivePath);
      if (!entry) continue;
      const bytes = await entry.async('uint8array');
      mediaRecords.push({
        id: meta.id,
        quizId: meta.quizId,
        mimeType: meta.mimeType,
        filename: meta.filename,
        blob: new Blob([new Uint8Array(bytes)], { type: meta.mimeType }),
      });
    }
  }

  const tx = db.transaction(
    ['folders', 'quizzes', 'attempts', 'media', 'preferences'],
    'readwrite'
  );

  for (const folder of payload.folders) {
    await tx.objectStore('folders').put(folder);
  }
  for (const quiz of payload.quizzes) {
    await tx.objectStore('quizzes').put(quiz);
  }
  if (Array.isArray(payload.attempts)) {
    for (const attempt of payload.attempts) {
      await tx.objectStore('attempts').put(attempt);
    }
  }
  for (const m of mediaRecords) {
    await tx.objectStore('media').put(m);
  }
  if (payload.preferences && typeof payload.preferences === 'object') {
    for (const [key, value] of Object.entries(payload.preferences)) {
      await tx.objectStore('preferences').put({ key, value });
    }
  }

  await tx.done;
  return {
    quizzes: payload.quizzes.length,
    folders: payload.folders.length,
  };
}
