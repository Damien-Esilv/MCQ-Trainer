import { useMemo, useState, type DragEvent } from 'react';
import { flattenFolderTree, getDescendantFolderIds } from '../../domain/folderTree';
import type { Folder, Quiz } from '../../domain/models/quiz';
import { useI18n } from '../hooks/useI18n';
import { ActionMenu } from './ActionMenu';
import { AppIcon } from './AppIcon';
import { QUIZ_DRAG_MIME } from './FolderBreadcrumb';

export type FolderFilter = 'all' | 'favorites' | 'uncategorized' | string;

interface FolderSidebarProps {
  folders: Folder[];
  quizzes: Quiz[];
  selectedFolder: FolderFilter;
  onSelectFolder: (filter: FolderFilter) => void;
  onCreateFolder: (parentId: string | null) => void;
  onEditFolder: (folder: Folder) => void;
  onDeleteFolder: (folder: Folder) => void;
  onDropQuiz?: (quizId: string, targetFolderId: string | null) => void;
}

export function FolderSidebar({
  folders,
  quizzes,
  selectedFolder,
  onSelectFolder,
  onCreateFolder,
  onEditFolder,
  onDeleteFolder,
  onDropQuiz,
}: FolderSidebarProps) {
  const { t } = useI18n();
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const treeNodes = useMemo(() => flattenFolderTree(folders), [folders]);

  const foldersWithChildren = useMemo(() => {
    const set = new Set<string>();
    for (const f of folders) {
      if (f.parentId) set.add(f.parentId);
    }
    return set;
  }, [folders]);

  const folderParentMap = useMemo(
    () => new Map(folders.map((f) => [f.id, f.parentId ?? null])),
    [folders]
  );

  const isVisible = (folderId: string): boolean => {
    let curr = folderParentMap.get(folderId) ?? null;
    const seen = new Set<string>();
    while (curr && !seen.has(curr)) {
      if (collapsedIds.has(curr)) return false;
      seen.add(curr);
      curr = folderParentMap.get(curr) ?? null;
    }
    return true;
  };

  const toggleCollapse = (folderId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
  };

  const handleDragOver = (e: DragEvent, key: string) => {
    if (!onDropQuiz || !e.dataTransfer.types.includes(QUIZ_DRAG_MIME)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverKey(key);
  };

  const handleDrop = (e: DragEvent, targetFolderId: string | null) => {
    setDragOverKey(null);
    if (!onDropQuiz) return;
    const quizId = e.dataTransfer.getData(QUIZ_DRAG_MIME);
    if (quizId) {
      e.preventDefault();
      onDropQuiz(quizId, targetFolderId);
    }
  };

  return (
    <aside className="card stack-md sidebar-card">
      <div className="row-between">
        <span className="section-eyebrow">{t('library.folders')}</span>
        <button
          type="button"
          className="btn btn--secondary btn--sm"
          onClick={() => onCreateFolder(null)}
        >
          <AppIcon name="plus" size={13} />
          <span>{t('library.newFolder')}</span>
        </button>
      </div>

      <nav className="sidebar-nav" aria-label={t('library.folders')}>
        <div className="folder-row">
          <div
            className={`folder-pill ${selectedFolder === 'all' ? 'folder-pill--active' : ''}`}
          >
            <button
              type="button"
              className="folder-item-btn"
              onClick={() => onSelectFolder('all')}
            >
              <AppIcon name="layers" size={15} />
              <span className="folder-item-label">{t('library.allQuizzes')}</span>
            </button>
            <span className="folder-chevron-slot" aria-hidden="true" />
            <span className="badge folder-count-badge">{quizzes.length}</span>
          </div>
          <span className="folder-menu-spacer" aria-hidden="true" />
        </div>

        <div className="folder-row">
          <div
            className={`folder-pill ${
              selectedFolder === 'favorites' ? 'folder-pill--active' : ''
            }`}
          >
            <button
              type="button"
              className="folder-item-btn"
              onClick={() => onSelectFolder('favorites')}
            >
              <AppIcon
                name="star"
                size={15}
                filled={quizzes.some((q) => q.isFavorite)}
              />
              <span className="folder-item-label">{t('library.favorites')}</span>
            </button>
            <span className="folder-chevron-slot" aria-hidden="true" />
            <span className="badge folder-count-badge">
              {quizzes.filter((q) => q.isFavorite).length}
            </span>
          </div>
          <span className="folder-menu-spacer" aria-hidden="true" />
        </div>

        <div className="folder-row">
          <div
            className={`folder-pill ${
              selectedFolder === 'uncategorized' ? 'folder-pill--active' : ''
            } ${dragOverKey === 'uncategorized' ? 'drop-target--over' : ''}`}
            onDragOver={(e) => handleDragOver(e, 'uncategorized')}
            onDragLeave={() => setDragOverKey(null)}
            onDrop={(e) => handleDrop(e, null)}
          >
            <button
              type="button"
              className="folder-item-btn"
              onClick={() => onSelectFolder('uncategorized')}
            >
              <AppIcon name="inbox" size={15} />
              <span className="folder-item-label">{t('library.uncategorized')}</span>
            </button>
            <span className="folder-chevron-slot" aria-hidden="true" />
            <span className="badge folder-count-badge">
              {quizzes.filter((q) => q.folderId === null).length}
            </span>
          </div>
          <span className="folder-menu-spacer" aria-hidden="true" />
        </div>

        {treeNodes.map(({ folder, depth }) => {
          if (!isVisible(folder.id)) return null;
          const hasChildren = foldersWithChildren.has(folder.id);
          const isCollapsed = collapsedIds.has(folder.id);
          const branchIds = getDescendantFolderIds(folders, folder.id);
          const count = quizzes.filter(
            (q) => q.folderId !== null && branchIds.has(q.folderId)
          ).length;

          return (
            <div
              key={folder.id}
              className="folder-row"
              style={depth > 0 ? { paddingLeft: `${Math.min(depth, 4) * 18}px` } : undefined}
            >
              <div
                className={`folder-pill ${
                  selectedFolder === folder.id ? 'folder-pill--active' : ''
                } ${dragOverKey === folder.id ? 'drop-target--over' : ''}`}
                onDragOver={(e) => handleDragOver(e, folder.id)}
                onDragLeave={() => setDragOverKey(null)}
                onDrop={(e) => handleDrop(e, folder.id)}
              >
                <button
                  type="button"
                  className="folder-item-btn"
                  onClick={() => onSelectFolder(folder.id)}
                  title={folder.name}
                >
                  <AppIcon name="folder" size={15} />
                  <span className="folder-item-label">{folder.name}</span>
                </button>

                <span className="folder-chevron-slot">
                  {hasChildren && (
                    <button
                      type="button"
                      className="btn btn--ghost btn--icon-xs"
                      onClick={() => toggleCollapse(folder.id)}
                      aria-label={folder.name}
                      aria-expanded={!isCollapsed}
                    >
                      <AppIcon
                        name={isCollapsed ? 'chevronRight' : 'chevronDown'}
                        size={13}
                      />
                    </button>
                  )}
                </span>

                <span className="badge folder-count-badge">{count}</span>
              </div>

              <ActionMenu
                items={[
                  {
                    label: t('library.newSubfolder'),
                    icon: 'plus',
                    onClick: () => onCreateFolder(folder.id),
                  },
                  {
                    label: t('common.rename'),
                    icon: 'edit',
                    onClick: () => onEditFolder(folder),
                  },
                  {
                    label: t('common.delete'),
                    icon: 'trash',
                    danger: true,
                    onClick: () => onDeleteFolder(folder),
                  },
                ]}
              />
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
