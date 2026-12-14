import type { ParseResult } from '../domain/models/quiz';
import { parseJsonQuiz } from './jsonParser';
import { unwrapOuterCodeFence } from './markdownHelpers';
import { parseMarkdownQuiz } from './markdownParser';
import { importQuizFromZip, type ZipImportResult } from './zipImporter';

export type DetectedFormat = 'json' | 'markdown' | 'zip';

export function detectTextFormat(text: string): 'json' | 'markdown' {
  const trimmed = unwrapOuterCodeFence(text).trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return 'json';
  }
  return 'markdown';
}

export function detectFileFormat(filename: string, content?: string): DetectedFormat {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.zip')) return 'zip';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'markdown';
  if (content !== undefined) return detectTextFormat(content);
  return 'markdown';
}

export function parseQuizText(text: string, forcedFormat?: 'json' | 'markdown'): ParseResult & {
  detectedFormat: 'json' | 'markdown';
} {
  const format = forcedFormat ?? detectTextFormat(text);
  const result = format === 'json' ? parseJsonQuiz(text) : parseMarkdownQuiz(text);
  return {
    ...result,
    detectedFormat: format,
  };
}

export async function parseQuizFile(file: File): Promise<ZipImportResult> {
  const format = detectFileFormat(file.name);
  if (format === 'zip') {
    const buf = await file.arrayBuffer();
    return importQuizFromZip(buf);
  }
  const text = await file.text();
  const parsed = format === 'json' ? parseJsonQuiz(text) : parseMarkdownQuiz(text);
  return {
    ...parsed,
    media: [],
    sourceFormat: format,
  };
}
