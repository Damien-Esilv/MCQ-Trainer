import type { ParseResult } from '../domain/models/quiz';
import { parseCsvQuiz } from './csvParser';
import { parseJsonQuiz } from './jsonParser';
import { unwrapOuterCodeFence } from './markdownHelpers';
import { parseMarkdownQuiz } from './markdownParser';
import { detectMoodleVariant, parseMoodleQuiz, type MoodleVariant } from './moodleParser';
import { importQuizFromZip, type ZipImportResult } from './zipImporter';

export type TextImportFormat =
  | 'json'
  | 'markdown'
  | 'csv'
  | 'moodle-xml'
  | 'moodle-gift'
  | 'moodle-aiken';

export type DetectedFormat = TextImportFormat | 'zip';

export type UserSelectedFormat = 'auto' | 'markdown' | 'json' | 'csv' | 'moodle' | 'zip';

function stripExtension(filename: string): string {
  return filename.replace(/\.[^.]+$/, '').trim() || 'Imported MCQ';
}

export function detectTextFormat(text: string): TextImportFormat {
  const trimmed = unwrapOuterCodeFence(text).trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return 'json';
  }
  if (/<\?xml|<quiz\b|<question\b/i.test(trimmed)) {
    return 'moodle-xml';
  }
  if (/^ANSWER\s*:\s*[A-Z]/im.test(trimmed) && /^[A-D][.)]\s+/m.test(trimmed)) {
    return 'moodle-aiken';
  }
  if (/\{[\s\S]*?(?:=|~|T|F|TRUE|FALSE)[\s\S]*?\}/.test(trimmed) && !/^##\s+/m.test(trimmed)) {
    return 'moodle-gift';
  }
  const firstLine = trimmed.split(/\r?\n/)[0] ?? '';
  if (
    !firstLine.startsWith('---') &&
    !firstLine.startsWith('#') &&
    /(question|prompt|enonce)/i.test(firstLine) &&
    /[,;\t]/.test(firstLine)
  ) {
    return 'csv';
  }
  return 'markdown';
}

export function detectFileFormat(filename: string, content?: string): DetectedFormat {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.zip')) return 'zip';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.csv') || lower.endsWith('.tsv')) return 'csv';
  if (lower.endsWith('.xml')) return 'moodle-xml';
  if (lower.endsWith('.gift')) return 'moodle-gift';
  if (lower.endsWith('.aiken')) return 'moodle-aiken';
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'markdown';
  if (content !== undefined) return detectTextFormat(content);
  return 'markdown';
}

function resolveForcedTextFormat(
  text: string,
  forced?: UserSelectedFormat | TextImportFormat
): TextImportFormat {
  if (!forced || forced === 'auto' || forced === 'zip') {
    return detectTextFormat(text);
  }
  if (forced === 'moodle') {
    return detectMoodleVariant(text);
  }
  return forced;
}

export function parseQuizText(
  text: string,
  forcedFormat?: UserSelectedFormat | TextImportFormat,
  titleFallback?: string
): ParseResult & {
  detectedFormat: TextImportFormat;
} {
  const format = resolveForcedTextFormat(text, forcedFormat);
  let result: ParseResult;
  if (format === 'json') {
    result = parseJsonQuiz(text);
  } else if (format === 'csv') {
    result = parseCsvQuiz(text, titleFallback);
  } else if (
    format === 'moodle-xml' ||
    format === 'moodle-gift' ||
    format === 'moodle-aiken'
  ) {
    result = parseMoodleQuiz(text, format as MoodleVariant, titleFallback);
  } else {
    result = parseMarkdownQuiz(text);
  }
  return {
    ...result,
    detectedFormat: format,
  };
}

export async function parseQuizFile(
  file: File,
  forcedFormat?: UserSelectedFormat
): Promise<ZipImportResult> {
  const isZip = forcedFormat === 'zip' || (!forcedFormat || forcedFormat === 'auto') && file.name.toLowerCase().endsWith('.zip');
  if (isZip) {
    const buf = await file.arrayBuffer();
    return importQuizFromZip(buf);
  }
  const text = await file.text();
  const format: TextImportFormat =
    forcedFormat && forcedFormat !== 'auto'
      ? resolveForcedTextFormat(text, forcedFormat)
      : (detectFileFormat(file.name, text) as TextImportFormat);

  const parsed = parseQuizText(text, format, stripExtension(file.name));
  return {
    ...parsed,
    media: [],
    sourceFormat: parsed.detectedFormat === 'json' ? 'json' : 'markdown',
  };
}
