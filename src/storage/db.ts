import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Attempt, Folder, Quiz } from '../domain/models/quiz';

export interface StoredMedia {
  id: string;
  quizId: string;
  mimeType: string;
  filename: string;
  blob: Blob;
}

export interface StoredPreference {
  key: string;
  value: unknown;
}

export interface TrashedQuiz {
  id: string;
  quiz: Quiz;
  attempts: Attempt[];
  mediaItems: StoredMedia[];
  deletedAt: number;
  expiresAt: number;
}

export interface QcmTrainerDB extends DBSchema {
  folders: {
    key: string;
    value: Folder;
  };
  quizzes: {
    key: string;
    value: Quiz;
    indexes: { 'by-folderId': string };
  };
  media: {
    key: string;
    value: StoredMedia;
    indexes: { 'by-quizId': string };
  };
  attempts: {
    key: string;
    value: Attempt;
    indexes: { 'by-quizId': string };
  };
  preferences: {
    key: string;
    value: StoredPreference;
  };
  trash: {
    key: string;
    value: TrashedQuiz;
  };
}

const DB_NAME = 'qcm-trainer-db';
const DB_VERSION = 2;

let dbPromise: Promise<IDBPDatabase<QcmTrainerDB>> | null = null;
let blockedCallbacks = new Set<() => void>();

export function onDbBlocked(cb: () => void): () => void {
  blockedCallbacks.add(cb);
  return () => blockedCallbacks.delete(cb);
}

export function getDb(): Promise<IDBPDatabase<QcmTrainerDB>> {
  if (!dbPromise) {
    dbPromise = openDB<QcmTrainerDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('folders')) {
          db.createObjectStore('folders', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('quizzes')) {
          const quizStore = db.createObjectStore('quizzes', { keyPath: 'id' });
          quizStore.createIndex('by-folderId', 'folderId');
        }
        if (!db.objectStoreNames.contains('media')) {
          const mediaStore = db.createObjectStore('media', { keyPath: 'id' });
          mediaStore.createIndex('by-quizId', 'quizId');
        }
        if (!db.objectStoreNames.contains('attempts')) {
          const attemptStore = db.createObjectStore('attempts', { keyPath: 'id' });
          attemptStore.createIndex('by-quizId', 'quizId');
        }
        if (!db.objectStoreNames.contains('preferences')) {
          db.createObjectStore('preferences', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('trash')) {
          db.createObjectStore('trash', { keyPath: 'id' });
        }
      },
      blocked() {
        for (const cb of blockedCallbacks) cb();
      },
      blocking() {
        dbPromise?.then((db) => db.close()).catch(() => {});
        dbPromise = null;
      },
      terminated() {
        dbPromise = null;
      },
    });
  }
  return dbPromise;
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}
