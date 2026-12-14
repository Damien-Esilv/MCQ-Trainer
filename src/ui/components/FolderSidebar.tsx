import { useMemo, useState } from 'react';
import { flattenFolderTree, getDescendantFolderIds } from '../../domain/folderTree';
import type { Folder, Quiz } from '../../domain/models/quiz';
import { useI18n } from '../hooks/useI18n';
import { ActionMenu } from './ActionMenu';
import { AppIcon } from './AppIcon';

export type FolderFilter = 'all' | 'uncategorized' | string;

interface FolderSidebarProps {
  folders: Folder[];
  quizzes: Quiz[];
  selectedFolder: FolderFilter;
  onSelectFolder: (filter: FolderFilter) => void;
  onCreateFolder: (parentId: string | null) => void;
  onEditFolder: (folder: Folder) => void;
  onDeleteFolder: (folder: Folder) => void;
}

export function FolderSidebar({
  folders,
  quizzes,
  selectedFolder,
  onSelectFolder,
  onCreateFolder,
  onEditFolder,
  onDeleteFolder,
}: FolderSidebarProps) {
  const { t } = useI18n();
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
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
        <button
          type="button"
          className={`folder-item ${selectedFolder === 'all' ? 'folder-item--active' : ''}`}
          onClick={() => onSelectFolder('all')}
        >
          <span className="folder-item-main">
            <AppIcon name="layers" size={15} />
            <span className="folder-item-label">{t('library.allQuizzes')}</span>
          </span>
          <span className="badge">{quizzes.length}</span>
        </button>

        <button
          type="button"
          className={`folder-item ${
            selectedFolder === 'uncategorized' ? 'folder-item--active' : ''
          }`}
          onClick={() => onSelectFolder('uncategorized')}
        >
          <span className="folder-item-main">
            <AppIcon name="folder" size={15} />
            <span className="folder-item-label">{t('library.uncategorized')}</span>
          </span>
          <span className="badge">
            {quizzes.filter((q) => q.folderId === null).length}
          </span>
        </button>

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
              <button
                type="button"
                className={`folder-item ${
                  selectedFolder === folder.id ? 'folder-item--active' : ''
                }`}
                onClick={() => onSelectFolder(folder.id)}
                title={folder.name}
              >
                <span className="folder-item-main">
                  <AppIcon name="folder" size={15} />
                  <span className="folder-item-label">{folder.name}</span>
                </span>
                <span className="badge">{count}</span>
              </button>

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
