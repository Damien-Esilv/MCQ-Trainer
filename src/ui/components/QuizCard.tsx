import { flattenFolderTree } from '../../domain/folderTree';
import type { Attempt, Folder, Quiz } from '../../domain/models/quiz';
import { useI18n } from '../hooks/useI18n';
import { getScoreBadgeClass } from '../utils/scoreBadge';
import { ActionMenu, type ActionMenuItem } from './ActionMenu';
import { AppIcon } from './AppIcon';

interface QuizCardProps {
  quiz: Quiz;
  folders: Folder[];
  attempts: Attempt[];
  onStart: (quiz: Quiz) => void;
  onOpenDetail: (quiz: Quiz) => void;
  onToggleFavorite: (quiz: Quiz) => void;
  onRename: (quiz: Quiz) => void;
  onDuplicate: (quiz: Quiz) => void;
  onDelete: (quiz: Quiz) => void;
  onMoveFolder: (quizId: string, folderId: string | null) => void;
  onExport: (quiz: Quiz, format: 'json' | 'markdown' | 'zip') => void;
}

export function QuizCard({
  quiz,
  folders,
  attempts,
  onStart,
  onOpenDetail,
  onToggleFavorite,
  onRename,
  onDuplicate,
  onDelete,
  onMoveFolder,
  onExport,
}: QuizCardProps) {
  const { t } = useI18n();
  const last = attempts[0];
  const hasMedia = Boolean(quiz.mediaMap && Object.keys(quiz.mediaMap).length > 0);
  const folderNodes = flattenFolderTree(folders);

  const menuItems: ActionMenuItem[] = [
    {
      label: t('library.details'),
      icon: 'info',
      onClick: () => onOpenDetail(quiz),
    },
    {
      label: t('common.rename'),
      icon: 'edit',
      onClick: () => onRename(quiz),
    },
    {
      label: t('common.duplicate'),
      icon: 'duplicate',
      onClick: () => onDuplicate(quiz),
    },
    {
      label: t('library.exportJson'),
      icon: 'download',
      onClick: () => onExport(quiz, 'json'),
    },
    {
      label: t('library.exportMd'),
      icon: 'download',
      onClick: () => onExport(quiz, 'markdown'),
    },
    ...(hasMedia
      ? [
          {
            label: t('library.exportZip'),
            icon: 'download' as const,
            onClick: () => onExport(quiz, 'zip'),
          },
        ]
      : []),
    {
      label: t('common.delete'),
      icon: 'trash',
      danger: true,
      onClick: () => onDelete(quiz),
    },
  ];

  return (
    <article className="card card--interactive quiz-card">
      <div className="quiz-card-top-row">
        <button
          type="button"
          className="quiz-card-body-btn stack-xs"
          onClick={() => onOpenDetail(quiz)}
        >
          <h3 className="quiz-card-title">{quiz.title}</h3>
          {quiz.description && (
            <p className="muted text-sm quiz-card-desc">{quiz.description}</p>
          )}
        </button>

        <button
          type="button"
          className={`btn btn--ghost btn--icon-sm favorite-star-btn ${
            quiz.isFavorite ? 'favorite-star-btn--active' : ''
          }`}
          onClick={() => onToggleFavorite(quiz)}
          aria-label={quiz.isFavorite ? t('library.favoriteRemove') : t('library.favoriteAdd')}
          title={quiz.isFavorite ? t('library.favoriteRemove') : t('library.favoriteAdd')}
        >
          <AppIcon name="star" size={15} filled={Boolean(quiz.isFavorite)} />
        </button>
      </div>

      <div className="row-wrap">
        <span className="badge badge--accent">
          {quiz.questions.length === 1
            ? t('common.questionCountOne')
            : t('common.questionsCount', { count: quiz.questions.length })}
        </span>
        {last && (
          <span className={`badge ${getScoreBadgeClass(last.percentage)}`}>
            {t('library.lastScore', { percent: Math.round(last.percentage) })}
          </span>
        )}
        {attempts.length > 0 && (
          <span className="badge">
            {t('library.attemptsCount', { count: attempts.length })}
          </span>
        )}
      </div>

      <div className="quiz-card-footer">
        <div className="row-between">
          <button
            type="button"
            className="btn btn--primary btn--practice"
            onClick={() => onStart(quiz)}
          >
            <AppIcon name="play" size={14} />
            <span>{t('library.start')}</span>
          </button>

          <div className="row" style={{ gap: 'var(--space-2)' }}>
            <select
              className="select text-xs quiz-card-folder-select"
              value={quiz.folderId ?? ''}
              aria-label={t('library.moveToFolder')}
              onChange={(e) => onMoveFolder(quiz.id, e.target.value || null)}
            >
              <option value="">{t('library.uncategorized')}</option>
              {folderNodes.map((n) => (
                <option key={n.folder.id} value={n.folder.id}>
                  {n.pathLabel}
                </option>
              ))}
            </select>
            <ActionMenu items={menuItems} />
          </div>
        </div>
      </div>
    </article>
  );
}
