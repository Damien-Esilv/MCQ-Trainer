import { useEffect, useMemo, useRef, useState } from 'react';
import type { Folder, Quiz } from '../../domain/models/quiz';
import { useI18n } from '../hooks/useI18n';
import { AppIcon } from './AppIcon';
import { Modal } from './Modal';

export interface CommandItem {
  id: string;
  label: string;
  subtitle?: string;
  icon: 'play' | 'folder' | 'history' | 'settings' | 'trash' | 'sun' | 'layers';
  onSelect: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  quizzes: Quiz[];
  folders: Folder[];
  onClose: () => void;
  onStartQuiz: (quiz: Quiz) => void;
  onOpenQuizDetail: (quiz: Quiz) => void;
  onNavigate: (screen: 'library' | 'stats' | 'settings' | 'trash') => void;
  onToggleTheme: () => void;
}

export function CommandPalette({
  open,
  quizzes,
  folders,
  onClose,
  onStartQuiz,
  onOpenQuizDetail,
  onNavigate,
  onToggleTheme,
}: CommandPaletteProps) {
  const { t } = useI18n();
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      window.requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const folderMap = new Map(folders.map((f) => [f.id, f.name]));
    const list: CommandItem[] = [
      {
        id: 'nav-library',
        label: t('nav.library'),
        icon: 'layers',
        onSelect: () => onNavigate('library'),
      },
      {
        id: 'nav-stats',
        label: t('nav.stats'),
        icon: 'history',
        onSelect: () => onNavigate('stats'),
      },
      {
        id: 'nav-settings',
        label: t('nav.settings'),
        icon: 'settings',
        onSelect: () => onNavigate('settings'),
      },
      {
        id: 'nav-trash',
        label: t('nav.trash'),
        icon: 'trash',
        onSelect: () => onNavigate('trash'),
      },
      {
        id: 'act-theme',
        label: t('palette.toggleTheme'),
        icon: 'sun',
        onSelect: onToggleTheme,
      },
    ];

    for (const quiz of quizzes) {
      const folderName = quiz.folderId ? folderMap.get(quiz.folderId) : undefined;
      list.push({
        id: `start-${quiz.id}`,
        label: quiz.title,
        subtitle: folderName
          ? `${folderName} · ${t('common.questionsCount', { count: quiz.questions.length })}`
          : t('common.questionsCount', { count: quiz.questions.length }),
        icon: 'play',
        onSelect: () => onStartQuiz(quiz),
      });
      list.push({
        id: `detail-${quiz.id}`,
        label: `${t('library.details')}: ${quiz.title}`,
        subtitle: folderName,
        icon: 'folder',
        onSelect: () => onOpenQuizDetail(quiz),
      });
    }
    return list;
  }, [quizzes, folders, t, onNavigate, onToggleTheme, onStartQuiz, onOpenQuizDetail]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 12);
    return items
      .filter(
        (it) =>
          it.label.toLowerCase().includes(q) ||
          (it.subtitle?.toLowerCase().includes(q) ?? false)
      )
      .slice(0, 20);
  }, [items, query]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const runItem = (item: CommandItem | undefined) => {
    if (!item) return;
    onClose();
    item.onSelect();
  };

  return (
    <Modal open={open} title={t('palette.title')} onClose={onClose} maxWidth="540px">
      <div className="stack-sm">
        <div className="search-input-wrap">
          <span className="search-input-icon">
            <AppIcon name="search" size={15} />
          </span>
          <input
            ref={inputRef}
            type="search"
            className="input search-input"
            placeholder={t('palette.placeholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                runItem(filtered[activeIdx]);
              }
            }}
          />
        </div>

        <div className="cmd-palette-list" role="listbox">
          {filtered.length === 0 ? (
            <p className="muted text-sm" style={{ margin: 'var(--space-3)', textAlign: 'center' }}>
              {t('palette.empty')}
            </p>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={idx === activeIdx}
                className={`cmd-palette-item ${idx === activeIdx ? 'cmd-palette-item--active' : ''}`}
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => runItem(item)}
              >
                <div className="row" style={{ gap: 'var(--space-2)', minWidth: 0 }}>
                  <AppIcon name={item.icon} size={15} />
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {item.label}
                  </span>
                </div>
                {item.subtitle && (
                  <span className="text-xs muted" style={{ flexShrink: 0 }}>
                    {item.subtitle}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </Modal>
  );
}
