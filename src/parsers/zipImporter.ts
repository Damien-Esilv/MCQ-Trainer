import JSZip from 'jszip';
import { t } from '../i18n';
import type { ParseResult, Quiz, ValidationIssue } from '../domain/models/quiz';
import { parseJsonQuiz, serializeQuizToJson } from './jsonParser';
import { parseMarkdownQuiz, serializeQuizToMarkdown } from './markdownParser';

export interface ExtractedZipMedia {
  zipPath: string;
  relativeKeys: string[];
  mimeType: string;
  bytes: Uint8Array;
}

export interface ZipImportResult extends ParseResult {
  media: ExtractedZipMedia[];
  sourceFormat?: 'json' | 'markdown';
}

const IMAGE_MIME_MAP: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
};

function getMimeType(filename: string): string | null {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  return IMAGE_MIME_MAP[ext] ?? null;
}

function normalizePath(path: string): string {
  const parts = path.replace(/\\/g, '/').split('/');
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      stack.pop();
    } else {
      stack.push(part);
    }
  }
  return stack.join('/');
}

export async function importQuizFromZip(
  input: ArrayBuffer | Uint8Array | Blob
): Promise<ZipImportResult> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(input);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return {
      errors: [{ message: t('validation.invalidJson', { detail }) }],
      media: [],
    };
  }

  const entries = Object.values(zip.files).filter(
    (entry) =>
      !entry.dir &&
      !entry.name.startsWith('__MACOSX/') &&
      !entry.name.split('/').some((seg) => seg.startsWith('.'))
  );

  const jsonEntry = entries.find((e) => e.name.toLowerCase().endsWith('.json'));
  const mdEntry = entries.find((e) => e.name.toLowerCase().endsWith('.md'));
  const quizEntry = jsonEntry ?? mdEntry;

  if (!quizEntry) {
    return {
      errors: [{ message: t('validation.unsupportedZipFormat') }],
      media: [],
    };
  }

  const text = await quizEntry.async('string');
  const sourceFormat: 'json' | 'markdown' = quizEntry === jsonEntry ? 'json' : 'markdown';
  const parsed: ParseResult =
    sourceFormat === 'json' ? parseJsonQuiz(text) : parseMarkdownQuiz(text);

  if (parsed.errors.length > 0 || !parsed.quiz) {
    return {
      errors: parsed.errors as ValidationIssue[],
      media: [],
      sourceFormat,
    };
  }

  const quizDirParts = quizEntry.name.replace(/\\/g, '/').split('/');
  quizDirParts.pop();
  const quizDir = quizDirParts.join('/');

  const media: ExtractedZipMedia[] = [];
  for (const entry of entries) {
    if (entry === quizEntry) continue;
    const mimeType = getMimeType(entry.name);
    if (!mimeType) continue;

    const bytes = await entry.async('uint8array');
    const normalizedZipPath = normalizePath(entry.name);
    const relativeKeys = new Set<string>([normalizedZipPath, `./${normalizedZipPath}`]);

    if (quizDir && normalizedZipPath.startsWith(`${quizDir}/`)) {
      const rel = normalizedZipPath.slice(quizDir.length + 1);
      relativeKeys.add(rel);
      relativeKeys.add(`./${rel}`);
    } else if (!quizDir) {
      relativeKeys.add(normalizedZipPath);
      relativeKeys.add(`./${normalizedZipPath}`);
    }

    media.push({
      zipPath: normalizedZipPath,
      relativeKeys: [...relativeKeys],
      mimeType,
      bytes,
    });
  }

  return {
    quiz: parsed.quiz,
    errors: [],
    media,
    sourceFormat,
  };
}

export async function exportQuizAsZipBlob(
  quiz: Quiz,
  resolveMediaBlob: (mediaId: string) => Promise<{ blob: Blob; pathHint?: string } | undefined>
): Promise<Blob> {
  const zip = new JSZip();
  zip.file('quiz.json', serializeQuizToJson(quiz));
  zip.file('quiz.md', serializeQuizToMarkdown(quiz));

  if (quiz.mediaMap) {
    const addedMediaIds = new Set<string>();
    for (const [rawPath, mediaId] of Object.entries(quiz.mediaMap)) {
      if (addedMediaIds.has(mediaId)) continue;
      const item = await resolveMediaBlob(mediaId);
      if (!item) continue;
      addedMediaIds.add(mediaId);
      const cleanPath = normalizePath(rawPath) || item.pathHint || `images/${mediaId}`;
      zip.file(cleanPath, item.blob);
    }
  }

  return zip.generateAsync({ type: 'blob' });
}
