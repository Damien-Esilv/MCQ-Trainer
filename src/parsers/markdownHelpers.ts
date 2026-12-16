import { t } from '../i18n';
import type { ClozeQuestion, ValidationIssue } from '../domain/models/quiz';

export function unwrapOuterCodeFence(text: string): string {
  const trimmed = text.trim();
  const match = trimmed.match(/^(`{3,})(?:markdown|md|json)?[ \t]*\n([\s\S]*?)\n\1$/i);
  return match ? match[2] : text;
}

export function parseFrontmatter(lines: string[]): {
  title?: string;
  description?: string;
  startIndex: number;
} {
  if (lines[0]?.trim() !== '---') {
    return { startIndex: 0 };
  }

  let endIndex = -1;
  for (let i = 1; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (trimmed === '---') {
      endIndex = i;
      break;
    }
    // Si on rencontre une vraie question avant un --- de fermeture, on bascule en mode tolérant
    if (/^##\s+/.test(trimmed) && !/^##\s*(?:title|description)\s*:/i.test(trimmed)) {
      break;
    }
  }

  let title: string | undefined;
  let description: string | undefined;

  if (endIndex !== -1) {
    for (let i = 1; i < endIndex; i += 1) {
      const match = lines[i].match(/^(?:#{1,6}\s*)?(\w+)\s*:\s*(.*)$/);
      if (!match) continue;
      const key = match[1].toLowerCase();
      const val = match[2].trim().replace(/^["']|["']$/g, '');
      if (key === 'title') title = val;
      if (key === 'description') description = val;
    }
    return { title, description, startIndex: endIndex + 1 };
  }

  // Fallback tolérant si le chat IA a rendu le frontmatter YAML sans --- de fermeture
  let idx = 1;
  while (idx < lines.length) {
    const trimmed = lines[idx].trim();
    if (trimmed === '') {
      idx += 1;
      continue;
    }
    const match = trimmed.match(/^(?:#{1,6}\s*)?(title|description)\s*:\s*(.*)$/i);
    if (match) {
      const key = match[1].toLowerCase();
      const val = match[2].trim().replace(/^["']|["']$/g, '');
      if (key === 'title') title = val;
      if (key === 'description') description = val;
      idx += 1;
      continue;
    }
    break;
  }

  if (title !== undefined || description !== undefined) {
    return { title, description, startIndex: idx };
  }

  return { startIndex: 0 };
}

export function isFenceToggle(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.startsWith('```') || trimmed.startsWith('~~~');
}

export function stripPinTag(text: string): { text: string; pinToBottom?: boolean } {
  if (/\s*\[pin\]\s*$/i.test(text)) {
    return {
      text: text.replace(/\s*\[pin\]\s*$/i, '').trim(),
      pinToBottom: true,
    };
  }
  return { text: text.trim() };
}

export type MarkdownQuestionKind =
  | 'single'
  | 'multiple'
  | 'matching-single'
  | 'matching-multiple'
  | 'ordering'
  | 'matrix-single'
  | 'matrix-multiple'
  | 'cloze';

export function parseTags(
  rawRest: string,
  lineNo: number,
  errors: ValidationIssue[]
): {
  id: string;
  points: number;
  kind?: MarkdownQuestionKind;
} {
  const tags: string[] = [];
  const idPart = rawRest
    .replace(/\[([^\]]+)\]/g, (_, tagContent: string) => {
      tags.push(tagContent.trim());
      return '';
    })
    .trim();

  let points = 1;
  let kind: MarkdownQuestionKind | undefined;

  for (const tag of tags) {
    const lower = tag.toLowerCase();
    if (lower.startsWith('points:')) {
      const val = Number(tag.slice('points:'.length).trim());
      points = Number.isFinite(val) && val > 0 ? val : -1;
    } else if (lower === 'matching:single') {
      kind = 'matching-single';
    } else if (lower === 'matching:multiple' || lower === 'matching') {
      kind = 'matching-multiple';
    } else if (lower === 'ordering') {
      kind = 'ordering';
    } else if (lower === 'matrix:single' || lower === 'matrix') {
      kind = 'matrix-single';
    } else if (lower === 'matrix:multiple') {
      kind = 'matrix-multiple';
    } else if (lower === 'cloze') {
      kind = 'cloze';
    } else if (lower === 'single' || lower === 'boolean') {
      kind = 'single';
    } else if (lower === 'multiple') {
      kind = 'multiple';
    } else {
      errors.push({
        line: lineNo,
        message: t('validation.mdUnknownTag', { line: lineNo, tag: `[${tag}]` }),
      });
    }
  }

  return { id: idPart, points, kind };
}

function findMatchingClozeEnd(line: string, contentStart: number): number {
  let braceDepth = 1;
  for (let i = contentStart; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '\\') {
      i += 1;
      continue;
    }
    if (ch === '{') {
      braceDepth += 1;
    } else if (ch === '}') {
      braceDepth -= 1;
      if (braceDepth === 0) return i;
    }
  }
  return -1;
}

function splitClozeOptions(inner: string): string[] {
  const parts: string[] = [];
  let start = 0;
  let braceDepth = 0;
  let mathDelim: '$' | '$$' | null = null;
  let inCode = false;

  for (let i = 0; i < inner.length; i += 1) {
    const ch = inner[i];
    if (ch === '\\') {
      i += 1;
      continue;
    }
    if (!mathDelim && ch === '`') {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;

    if (ch === '$') {
      const isDouble = inner[i + 1] === '$';
      if (mathDelim === null) {
        mathDelim = isDouble ? '$$' : '$';
        if (isDouble) i += 1;
      } else if (mathDelim === '$$' && isDouble) {
        mathDelim = null;
        i += 1;
      } else if (mathDelim === '$' && !isDouble) {
        mathDelim = null;
      }
      continue;
    }

    if (ch === '{') {
      braceDepth += 1;
    } else if (ch === '}' && braceDepth > 0) {
      braceDepth -= 1;
    } else if (ch === '|' && mathDelim === null && braceDepth === 0) {
      parts.push(inner.slice(start, i));
      start = i + 1;
    }
  }

  parts.push(inner.slice(start));
  return parts.map((p) => p.trim()).filter((p) => p.length > 0);
}

export function extractClozeBlanks(prompt: string): {
  normalizedPrompt: string;
  blanks: ClozeQuestion['blanks'];
} {
  const blanks: ClozeQuestion['blanks'] = {};
  const lines = prompt.split('\n');
  let inFence = false;
  let blankIndex = 0;

  const processedLines = lines.map((line) => {
    if (isFenceToggle(line)) {
      inFence = !inFence;
      return line;
    }
    if (inFence) return line;

    let out = '';
    for (let i = 0; i < line.length; i += 1) {
      if (line[i] === '`' && line.indexOf('`', i + 1) !== -1) {
        const closeTick = line.indexOf('`', i + 1);
        out += line.slice(i, closeTick + 1);
        i = closeTick;
        continue;
      }
      if (line[i] === '{' && line[i + 1] === '=') {
        const braceEnd = findMatchingClozeEnd(line, i + 2);
        if (braceEnd !== -1) {
          blankIndex += 1;
          const parts = splitClozeOptions(line.slice(i + 2, braceEnd));
          const id = String(blankIndex);
          blanks[id] = { options: parts, correctOption: parts[0] ?? '' };
          out += `{{${id}}}`;
          i = braceEnd;
          continue;
        }
      }
      out += line[i];
    }
    return out;
  });

  return { normalizedPrompt: processedLines.join('\n'), blanks };
}
