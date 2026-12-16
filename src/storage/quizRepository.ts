import type { Quiz } from '../domain/models/quiz';
import type { ExtractedZipMedia } from '../parsers/zipImporter';
import { exportQuizAsZipBlob } from '../parsers/zipImporter';
import { serializeQuizToJson } from '../parsers/jsonParser';
import { serializeQuizToMarkdown } from '../parsers/markdownParser';
import {
  deleteStoredQuiz,
  generateId,
  getStoredQuiz,
  listStoredQuizzes,
  saveStoredQuiz,
} from './tauriStore';
import {
  deleteMediaByQuiz,
  getMediaItem,
  listMediaByQuiz,
  saveMediaItem,
} from './mediaRepository';
import { clearHistoryForQuiz } from './historyRepository';

export async function listQuizzes(): Promise<Quiz[]> {
  const all = await listStoredQuizzes();
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getQuiz(id: string): Promise<Quiz | undefined> {
  const quiz = await getStoredQuiz(id);
  return quiz ?? undefined;
}

export async function saveQuiz(quiz: Quiz): Promise<Quiz> {
  await saveStoredQuiz(quiz);
  return quiz;
}

export async function importParsedQuiz(
  parsedQuiz: Omit<Quiz, 'id' | 'folderId' | 'createdAt' | 'updatedAt'>,
  options: {
    folderId: string | null;
    media?: ExtractedZipMedia[];
  }
): Promise<Quiz> {
  const quizId = generateId('qcm');
  const now = Date.now();
  const mediaMap: Record<string, string> = {};

  if (options.media && options.media.length > 0) {
    for (const item of options.media) {
      const mediaId = generateId('med');
      const copiedBytes = new Uint8Array(item.bytes);
      const blob = new Blob([copiedBytes], { type: item.mimeType });
      await saveMediaItem({
        id: mediaId,
        quizId,
        mimeType: item.mimeType,
        filename: item.zipPath,
        blob,
      });
      for (const relKey of item.relativeKeys) {
        mediaMap[relKey] = mediaId;
      }
    }
  }

  const quiz: Quiz = {
    ...parsedQuiz,
    id: quizId,
    folderId: options.folderId,
    mediaMap: Object.keys(mediaMap).length > 0 ? mediaMap : undefined,
    createdAt: now,
    updatedAt: now,
  };

  return saveQuiz(quiz);
}

export async function renameQuiz(id: string, title: string): Promise<Quiz | undefined> {
  const existing = await getQuiz(id);
  if (!existing) return undefined;
  return saveQuiz({
    ...existing,
    title: title.trim(),
    updatedAt: Date.now(),
  });
}

export async function moveQuizToFolder(
  id: string,
  folderId: string | null
): Promise<Quiz | undefined> {
  const existing = await getQuiz(id);
  if (!existing) return undefined;
  return saveQuiz({
    ...existing,
    folderId,
    updatedAt: Date.now(),
  });
}

export async function toggleQuizFavorite(id: string): Promise<Quiz | undefined> {
  const existing = await getQuiz(id);
  if (!existing) return undefined;
  return saveQuiz({
    ...existing,
    isFavorite: !existing.isFavorite,
    updatedAt: Date.now(),
  });
}

export async function duplicateQuiz(id: string, copySuffix: string): Promise<Quiz | undefined> {
  const existing = await getQuiz(id);
  if (!existing) return undefined;
  const newQuizId = generateId('qcm');
  const now = Date.now();
  let newMediaMap: Record<string, string> | undefined;

  if (existing.mediaMap) {
    const oldToNew = new Map<string, string>();
    const existingMedia = await listMediaByQuiz(existing.id);
    for (const m of existingMedia) {
      const newMedId = generateId('med');
      oldToNew.set(m.id, newMedId);
      await saveMediaItem({
        ...m,
        id: newMedId,
        quizId: newQuizId,
      });
    }
    newMediaMap = {};
    for (const [k, oldMedId] of Object.entries(existing.mediaMap)) {
      newMediaMap[k] = oldToNew.get(oldMedId) ?? oldMedId;
    }
  }

  const duplicated: Quiz = {
    ...existing,
    id: newQuizId,
    title: `${existing.title} ${copySuffix}`,
    mediaMap: newMediaMap,
    createdAt: now,
    updatedAt: now,
  };

  return saveQuiz(duplicated);
}

export async function deleteQuiz(id: string): Promise<void> {
  await deleteMediaByQuiz(id, true);
  await clearHistoryForQuiz(id);
  await deleteStoredQuiz(id);
}

export async function exportQuizFile(
  quiz: Quiz,
  format: 'json' | 'markdown' | 'zip'
): Promise<{ blob: Blob; filename: string }> {
  const slug =
    quiz.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '') || 'qcm';

  if (format === 'json') {
    return {
      blob: new Blob([serializeQuizToJson(quiz)], { type: 'application/json;charset=utf-8' }),
      filename: `${slug}.json`,
    };
  }

  if (format === 'markdown') {
    return {
      blob: new Blob([serializeQuizToMarkdown(quiz)], { type: 'text/markdown;charset=utf-8' }),
      filename: `${slug}.md`,
    };
  }

  const zipBlob = await exportQuizAsZipBlob(quiz, async (mediaId) => {
    const item = await getMediaItem(mediaId);
    return item ? { blob: item.blob, pathHint: item.filename } : undefined;
  });

  return {
    blob: zipBlob,
    filename: `${slug}.zip`,
  };
}
