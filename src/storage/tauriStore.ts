import { invoke } from '@tauri-apps/api/core';
import { save } from '@tauri-apps/plugin-dialog';
import type { Attempt, Quiz } from '../domain/models/quiz';

export interface StoredMediaMeta {
  id: string;
  quizId: string;
  mimeType: string;
  filename: string;
}

export interface StoredMedia extends StoredMediaMeta {
  blob: Blob;
}

export interface TrashedQuiz {
  id: string;
  quiz: Quiz;
  attempts: Attempt[];
  mediaItems: StoredMediaMeta[];
  deletedAt: number;
  expiresAt: number;
}

export type CollectionName = 'folders' | 'attempts' | 'preferences' | 'trash' | 'session_draft';

export function readCollection<T>(name: CollectionName): Promise<T> {
  return invoke<T>('storage_read_collection', { name });
}

export function writeCollection<T>(name: CollectionName, data: T): Promise<void> {
  return invoke('storage_write_collection', { name, data });
}

export function listStoredQuizzes(): Promise<Quiz[]> {
  return invoke<Quiz[]>('storage_list_quizzes');
}

export function getStoredQuiz(id: string): Promise<Quiz | null> {
  return invoke<Quiz | null>('storage_get_quiz', { id });
}

export function saveStoredQuiz(quiz: Quiz): Promise<void> {
  return invoke('storage_save_quiz', { quiz });
}

export function deleteStoredQuiz(id: string): Promise<void> {
  return invoke('storage_delete_quiz', { id });
}

export function saveStoredMedia(meta: StoredMediaMeta, bytes: Uint8Array): Promise<void> {
  return invoke('storage_save_media', { meta, bytes: Array.from(bytes) });
}

export function saveStoredMediaMetaBatch(items: StoredMediaMeta[]): Promise<void> {
  return invoke('storage_save_media_meta_batch', { items });
}

export function listStoredMedia(quizId?: string): Promise<StoredMediaMeta[]> {
  return invoke<StoredMediaMeta[]>('storage_list_media', { quizId: quizId ?? null });
}

export async function readStoredMediaBlob(meta: StoredMediaMeta): Promise<StoredMedia> {
  const buf = await invoke<ArrayBuffer>('storage_read_media_bytes', { id: meta.id });
  return {
    ...meta,
    blob: new Blob([buf], { type: meta.mimeType }),
  };
}

export function deleteStoredMediaByQuiz(quizId: string, deleteFiles: boolean): Promise<void> {
  return invoke('storage_delete_media_by_quiz', { quizId, deleteFiles });
}

export function deleteStoredMediaFiles(ids: string[]): Promise<void> {
  if (ids.length === 0) return Promise.resolve();
  return invoke('storage_delete_media_files', { ids });
}

export async function saveExportBlob(blob: Blob, filename: string): Promise<boolean> {
  const ext = filename.split('.').pop()?.toLowerCase();
  const targetPath = await save({
    defaultPath: filename,
    filters: ext ? [{ name: ext.toUpperCase(), extensions: [ext] }] : undefined,
  });
  if (!targetPath) return false;
  const buf = await blob.arrayBuffer();
  await invoke('export_write_file', new Uint8Array(buf), {
    headers: { 'x-target-path': encodeURIComponent(targetPath) },
  });
  return true;
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}
