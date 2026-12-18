import { useMemo, useState, type DragEvent } from 'react';
import type { Folder } from '../../domain/models/quiz';
import { useI18n } from '../hooks/useI18n';
import { AppIcon } from './AppIcon';
import type { FolderFilter } from './FolderSidebar';

export const QUIZ_DRAG_MIME = 'application/x-mcq-quiz-id';

interface FolderBreadcrumbProps {
  folders: Folder[];
  selectedFolder: FolderFilter;
  onSelectFolder: (filter: FolderFilter) => void;
  onDropQuiz?: (quizId: string, targetFolderId: string | null) => void;
}

export function FolderBreadcrumb({
  folders,
  selectedFolder,
  onSelectFolder,
  onDropQuiz,
}: FolderBreadcrumbProps) {
  const { t } = useI18n();
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const trail = useMemo(() => {
    if (
      selectedFolder === 'all' ||
      selectedFolder === 'favorites' ||
      selectedFolder === 'uncategorized'
    ) {
      return [];
    }
    const byId = new Map(folders.map((f) => [f.id, f]));
    const chain: Folder[] = [];
    const seen = new Set<string>();
    let curr: Folder | undefined = byId.get(selectedFolder);
    while (curr && !seen.has(curr.id)) {
      chain.unshift(curr);
      seen.add(curr.id);
      curr = curr.parentId ? byId.get(curr.parentId) : undefined;
    }
    return chain;
  }, [folders, selectedFolder]);

  const handleDragOver = (e: DragEvent, targetKey: string) => {
    if (!onDropQuiz) return;
    if (!e.dataTransfer.types.includes(QUIZ_DRAG_MIME)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverId(targetKey);
  };

  const handleDrop = (e: DragEvent, targetFolderId: string | null) => {
    setDragOverId(null);
    if (!onDropQuiz) return;
    const quizId = e.dataTransfer.getData(QUIZ_DRAG_MIME);
    if (quizId) {
      e.preventDefault();
      onDropQuiz(quizId, targetFolderId);
    }
  };

  return (
    <nav className="finder-breadcrumb" aria-label={t('library.folders')}>
      <button
        type="button"
        className={`finder-crumb-btn ${selectedFolder === 'all' ? 'finder-crumb-btn--current' : ''} ${
          dragOverId === '__root__' ? 'drop-target--over' : ''
        }`}
        onClick={() => onSelectFolder('all')}
        onDragOver={(e) => handleDragOver(e, '__root__')}
        onDragLeave={() => setDragOverId(null)}
        onDrop={(e) => handleDrop(e, null)}
      >
        <AppIcon name="layers" size={14} />
        <span>{t('library.allQuizzes')}</span>
      </button>

      {selectedFolder === 'favorites' && (
        <>
          <AppIcon name="chevronRight" size={13} />
          <span className="finder-crumb-btn finder-crumb-btn--current">
            <AppIcon name="star" size={13} filled />
            <span>{t('library.favorites')}</span>
          </span>
        </>
      )}

      {selectedFolder === 'uncategorized' && (
        <>
          <AppIcon name="chevronRight" size={13} />
          <span className="finder-crumb-btn finder-crumb-btn--current">
            <AppIcon name="inbox" size={13} />
            <span>{t('library.uncategorized')}</span>
          </span>
        </>
      )}

      {trail.map((folder, idx) => {
        const isLast = idx === trail.length - 1;
        return (
          <span key={folder.id} className="row" style={{ gap: '4px' }}>
            <AppIcon name="chevronRight" size={13} />
            <button
              type="button"
              className={`finder-crumb-btn ${isLast ? 'finder-crumb-btn--current' : ''} ${
                dragOverId === folder.id ? 'drop-target--over' : ''
              }`}
              onClick={() => onSelectFolder(folder.id)}
              onDragOver={(e) => handleDragOver(e, folder.id)}
              onDragLeave={() => setDragOverId(null)}
              onDrop={(e) => handleDrop(e, folder.id)}
            >
              <AppIcon name="folder" size={13} />
              <span>{folder.name}</span>
            </button>
          </span>
        );
      })}
    </nav>
  );
}
