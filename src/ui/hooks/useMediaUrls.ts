import { useEffect, useState } from 'react';
import type { Quiz } from '../../domain/models/quiz';
import { listMediaByIds } from '../../storage/mediaRepository';

export function useMediaUrls(quiz: Quiz | null): Record<string, string> {
  const [urls, setUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!quiz || !quiz.mediaMap || Object.keys(quiz.mediaMap).length === 0) {
      setUrls({});
      return;
    }

    let cancelled = false;
    const createdObjectUrls: string[] = [];
    const mediaIds = Array.from(new Set(Object.values(quiz.mediaMap)));

    listMediaByIds(mediaIds).then((items) => {
      if (cancelled) return;
      const idToUrl = new Map<string, string>();
      for (const item of items) {
        const objUrl = URL.createObjectURL(item.blob);
        createdObjectUrls.push(objUrl);
        idToUrl.set(item.id, objUrl);
      }
      const mapped: Record<string, string> = {};
      for (const [relPath, mediaId] of Object.entries(quiz.mediaMap ?? {})) {
        const objUrl = idToUrl.get(mediaId);
        if (objUrl) {
          mapped[relPath] = objUrl;
          mapped[relPath.replace(/^\.\//, '')] = objUrl;
        }
      }
      setUrls(mapped);
    });

    return () => {
      cancelled = true;
      for (const u of createdObjectUrls) {
        URL.revokeObjectURL(u);
      }
    };
  }, [quiz]);

  return urls;
}
