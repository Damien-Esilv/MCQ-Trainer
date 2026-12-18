import { useState, type DragEvent } from 'react';
import { getDescendantFolderIds } from '../../domain/folderTree';
import type { Attempt, Folder, Quiz } from '../../domain/models/quiz';
import { useI18n } from '../hooks/useI18n';
import { AppIcon } from './AppIcon';
import { QUIZ_DRAG_MIME } from './FolderBreadcrumb';
import { ScoreHistoryChart } from './ScoreHistoryChart';

interface LibraryFolderSectionProps {
  folders: Folder[];
  quizzes: Quiz[];
  childSubfolders: Folder[];
  selectedFolderPath: string | null;
  selectedFolderAttempts: Attempt[];
  folderWeakReview: { reviewQuiz: Quiz; missedCount: number } | null;
  onSelectFolder: (folderId: string) => void;
  onStartFolderReview: (reviewQuiz: Quiz) => void;
  onReviewAttempt?: (quiz: Quiz, attempt: Attempt) => void;
  onDropQuiz: (quizId: string, targetFolderId: string) => void;
}

export function LibraryFolderSection({
  folders,
  quizzes,
  childSubfolders,
  selectedFolderPath,
  selectedFolderAttempts,
  folderWeakReview,
  onSelectFolder,
  onStartFolderReview,
  onReviewAttempt,
  onDropQuiz,
}: LibraryFolderSectionProps) {
  const { t } = useI18n();
  const [subfolderDragId, setSubfolderDragId] = useState<string | null>(null);

  const handleSubfolderDragOver = (e: DragEvent, subId: string) => {
    if (!e.dataTransfer.types.includes(QUIZ_DRAG_MIME)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setSubfolderDragId(subId);
  };

  return (
    <>
      {selectedFolderPath && (selectedFolderAttempts.length > 0 || folderWeakReview) && (
        <section className="card folder-progress-card stack-xs">
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
            <strong className="text-sm">
              {t('library.folderProgress', { name: selectedFolderPath })}
            </strong>
            <div className="row" style={{ gap: 'var(--space-2)' }}>
              {folderWeakReview && (
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => onStartFolderReview(folderWeakReview.reviewQuiz)}
                >
                  <AppIcon name="rotateCcw" size={13} />
                  <span>
                    {t('library.practiceFolderWeak', { count: folderWeakReview.missedCount })}
                  </span>
                </button>
              )}
              <span className="badge">
                {t('library.attemptsCount', { count: selectedFolderAttempts.length })}
              </span>
            </div>
          </div>
          {selectedFolderAttempts.length > 0 && (
            <ScoreHistoryChart
              attempts={selectedFolderAttempts}
              compact
              fullWidth
              onSelectAttempt={
                onReviewAttempt
                  ? (att) => {
                      const quiz = quizzes.find((q) => q.id === att.quizId);
                      if (quiz) onReviewAttempt(quiz, att);
                    }
                  : undefined
              }
            />
          )}
        </section>
      )}

      {childSubfolders.length > 0 && (
        <div className="stack-xs">
          <span className="section-eyebrow">{t('library.subfoldersSection')}</span>
          <div className="subfolder-grid">
            {childSubfolders.map((sub) => {
              const subBranch = getDescendantFolderIds(folders, sub.id);
              const subCount = quizzes.filter(
                (q) => q.folderId !== null && subBranch.has(q.folderId)
              ).length;
              return (
                <button
                  key={sub.id}
                  type="button"
                  className={`card card--interactive folder-grid-card ${
                    subfolderDragId === sub.id ? 'drop-target--over' : ''
                  }`}
                  onClick={() => onSelectFolder(sub.id)}
                  onDragOver={(e) => handleSubfolderDragOver(e, sub.id)}
                  onDragLeave={() => setSubfolderDragId(null)}
                  onDrop={(e) => {
                    setSubfolderDragId(null);
                    const qId = e.dataTransfer.getData(QUIZ_DRAG_MIME);
                    if (qId) {
                      e.preventDefault();
                      onDropQuiz(qId, sub.id);
                    }
                  }}
                >
                  <div className="row" style={{ gap: 'var(--space-3)', minWidth: 0 }}>
                    <span className="folder-grid-icon">
                      <AppIcon name="folder" size={18} />
                    </span>
                    <div className="stack-xs" style={{ minWidth: 0, textAlign: 'left', gap: '2px' }}>
                      <strong className="quiz-card-title" style={{ fontSize: 'var(--text-base)' }}>
                        {sub.name}
                      </strong>
                      <span className="text-xs muted">
                        {subCount === 1
                          ? t('common.mcqCountOne')
                          : t('common.mcqsCount', { count: subCount })}
                      </span>
                    </div>
                  </div>
                  <AppIcon name="chevronRight" size={16} />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
