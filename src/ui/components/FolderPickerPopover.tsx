import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { flattenFolderTree, getFolderPathLabel } from '../../domain/folderTree';
import type { Folder } from '../../domain/models/quiz';
import { useI18n } from '../hooks/useI18n';
import { AppIcon } from './AppIcon';

interface FolderPickerPopoverProps {
  folders: Folder[];
  value: string | null;
  onChange: (folderId: string | null) => void;
  placeholder?: string;
  triggerClassName?: string;
  align?: 'left' | 'right';
}

export function FolderPickerPopover({
  folders,
  value,
  onChange,
  placeholder,
  triggerClassName = '',
  align = 'right',
}: FolderPickerPopoverProps) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [coords, setCoords] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 280,
  });
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const treeNodes = useMemo(() => flattenFolderTree(folders), [folders]);

  const filteredNodes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return treeNodes;
    return treeNodes.filter(
      (n) =>
        n.folder.name.toLowerCase().includes(q) || n.pathLabel.toLowerCase().includes(q)
    );
  }, [treeNodes, query]);

  const currentLabel = useMemo(() => {
    if (!value) return placeholder ?? t('library.uncategorized');
    return getFolderPathLabel(folders, value) ?? t('library.uncategorized');
  }, [folders, value, placeholder, t]);

  useEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const popWidth = Math.max(270, Math.min(340, rect.width + 60));
      const rawLeft = align === 'right' ? rect.right - popWidth : rect.left;
      const clampedLeft = Math.max(12, Math.min(rawLeft, window.innerWidth - popWidth - 12));
      const estimatedHeight = 320;
      const openUpward = rect.bottom + estimatedHeight > window.innerHeight - 16 && rect.top > estimatedHeight;
      const top = openUpward ? Math.max(12, rect.top - estimatedHeight - 6) : rect.bottom + 6;
      setCoords({ top, left: clampedLeft, width: popWidth });
    };
    updatePosition();
    window.requestAnimationFrame(() => searchRef.current?.focus());

    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, align]);

  const handleSelect = (folderId: string | null) => {
    onChange(folderId);
    setOpen(false);
    setQuery('');
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`folder-picker-trigger ${triggerClassName}`.trim()}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={currentLabel}
        onClick={() => setOpen((prev) => !prev)}
      >
        <AppIcon name={value ? 'folder' : 'inbox'} size={14} />
        <span className="folder-picker-label">{currentLabel}</span>
        <AppIcon name="chevronDown" size={14} />
      </button>

      {open &&
        createPortal(
          <div
            ref={popoverRef}
            className="folder-picker-popover"
            role="listbox"
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
            }}
          >
            <div className="folder-picker-search-wrap">
              <span className="folder-picker-search-icon">
                <AppIcon name="search" size={13} />
              </span>
              <input
                ref={searchRef}
                type="search"
                className="input folder-picker-search text-sm"
                placeholder={t('library.searchFoldersPlaceholder')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="folder-picker-list">
              {(!query.trim() ||
                t('library.uncategorized').toLowerCase().includes(query.trim().toLowerCase())) && (
                <button
                  type="button"
                  role="option"
                  aria-selected={value === null}
                  className={`folder-picker-option ${value === null ? 'folder-picker-option--active' : ''}`}
                  onClick={() => handleSelect(null)}
                >
                  <AppIcon name="inbox" size={14} />
                  <span className="folder-picker-option-label">{t('library.uncategorized')}</span>
                  {value === null && <AppIcon name="check" size={14} />}
                </button>
              )}

              {filteredNodes.map((node) => {
                const active = value === node.folder.id;
                const indent = query.trim() ? 0 : Math.min(node.depth, 4) * 14;
                return (
                  <button
                    key={node.folder.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    className={`folder-picker-option ${active ? 'folder-picker-option--active' : ''}`}
                    style={{ paddingLeft: `${10 + indent}px` }}
                    title={node.pathLabel}
                    onClick={() => handleSelect(node.folder.id)}
                  >
                    <AppIcon name="folder" size={14} />
                    <span className="folder-picker-option-label">
                      {query.trim() ? node.pathLabel : node.folder.name}
                    </span>
                    {active && <AppIcon name="check" size={14} />}
                  </button>
                );
              })}

              {filteredNodes.length === 0 && query.trim() && (
                <div className="folder-picker-empty muted text-xs">
                  {t('library.noMatchingFolders')}
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
