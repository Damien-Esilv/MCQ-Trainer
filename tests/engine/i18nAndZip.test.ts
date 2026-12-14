import { describe, expect, it } from 'vitest';
import { getLocale, setLocale, t } from '../../src/i18n';
import fr from '../../src/i18n/locales/fr.json';
import en from '../../src/i18n/locales/en.json';
import { exportQuizAsZipBlob, importQuizFromZip } from '../../src/parsers/zipImporter';
import type { Quiz } from '../../src/domain/models/quiz';

function collectLeafKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys;
}

describe('i18n & ZIP round-trip', () => {
  it('interpolates params and maintains strict key parity between fr.json and en.json', () => {
    const frKeys = collectLeafKeys(fr as Record<string, unknown>).sort();
    const enKeys = collectLeafKeys(en as Record<string, unknown>).sort();
    expect(frKeys).toEqual(enKeys);

    const prev = getLocale();
    setLocale('en');
    expect(getLocale()).toBe('en');
    expect(t('common.mcqsCount', { count: 4 })).toBe('4 MCQs');
    setLocale('fr');
    expect(t('common.mcqsCount', { count: 4 })).toBe('4 QCM');
    setLocale(prev);
  });

  it('exports a quiz with media to ZIP and re-imports it cleanly', async () => {
    const quiz: Quiz = {
      id: 'qcm-zip-1',
      schemaVersion: '1.1',
      title: 'Network Security',
      description: 'With diagram',
      folderId: null,
      mediaMap: { './images/diagram.png': 'med-1' },
      createdAt: 1,
      updatedAt: 1,
      questions: [
        {
          id: 'Q1',
          type: 'single',
          points: 1,
          prompt: 'See ![diagram](./images/diagram.png)',
          options: [
            { id: 'a', text: 'TLS' },
            { id: 'b', text: 'Telnet' },
          ],
          correctOptionIds: ['a'],
        },
      ],
    };

    const fakePng = new Blob([new Uint8Array([137, 80, 78, 71])], {
      type: 'image/png',
    });

    const zipBlob = await exportQuizAsZipBlob(quiz, async (mediaId) =>
      mediaId === 'med-1'
        ? { blob: fakePng, pathHint: 'images/diagram.png' }
        : undefined
    );

    const buf = await zipBlob.arrayBuffer();
    const reimported = await importQuizFromZip(buf);
    expect(reimported.errors).toEqual([]);
    expect(reimported.quiz?.title).toBe('Network Security');
    expect(reimported.media).toHaveLength(1);
    expect(reimported.media[0].relativeKeys).toContain('./images/diagram.png');
  });
});
