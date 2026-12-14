import { useMemo } from 'react';
import { getMissedQuestionIds } from '../../domain/engine/quizEngine';
import { getFolderPathLabel } from '../../domain/folderTree';
import type { Attempt, Folder, Quiz } from '../../domain/models/quiz';
import { AppIcon } from '../components/AppIcon';
import { ScoreHistoryChart } from '../components/ScoreHistoryChart';
import { useI18n } from '../hooks/useI18n';

interface QuizDetailViewProps {
  quiz: Quiz;
  folders: Folder[];
  attempts: Attempt[];
  onBack: () => void;
  onConfigure: (quiz: Quiz) => void;
  onRetryMissed: (quiz: Quiz, questionIds: string[]) => void;
  onExport: (quiz: Quiz, format: 'json' | 'markdown' | 'zip') => void;
  onDelete: (quiz: Quiz) => void;
}

export function QuizDetailView({
  quiz,
  folders,
  attempts,
  onBack,
  onConfigure,
  onRetryMissed,
  onExport,
  onDelete,
}: QuizDetailViewProps) {
  const { t } = useI18n();

  const sortedAsc = useMemo(
    () => [...attempts].sort((a, b) => a.createdAt - b.createdAt),
    [attempts]
  );
  const sortedDesc = useMemo(() => [...sortedAsc].reverse(), [sortedAsc]);

  const folderLabel =
    getFolderPathLabel(folders, quiz.folderId) ?? t('library.uncategorized');

  const bestPct = useMemo(() => {
    if (attempts.length === 0) return null;
    return Math.round(Math.max(...attempts.map((a) => a.percentage)));
  }, [attempts]);

  const avgPct = useMemo(() => {
    if (attempts.length === 0) return null;
    const sum = attempts.reduce((acc, a) => acc + a.percentage, 0);
    return Math.round(sum / attempts.length);
  }, [attempts]);

  const latestMissed = useMemo(() => {
    const latest = sortedDesc[0];
    return latest ? getMissedQuestionIds(latest) : [];
  }, [sortedDesc]);

  const hasMedia = Boolean(quiz.mediaMap && Object.keys(quiz.mediaMap).length > 0);

  return (
    <div className="stack-lg animate-fade-in" style={{ maxWidth: '920px', margin: '0 auto' }}>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-3)' }}>
        <button type="button" className="btn btn--secondary" onClick={onBack}>
          <AppIcon name="arrowLeft" size={15} />
          <span>{t('common.back')}</span>
        </button>

        <div className="row-wrap">
          {latestMissed.length > 0 && (
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => onRetryMissed(quiz, latestMissed)}
            >
              <AppIcon name="rotateCcw" size={15} />
              <span>{t('quizDetail.retryAllMissed', { count: latestMissed.length })}</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn--primary btn--practice"
            onClick={() => onConfigure(quiz)}
          >
            <AppIcon name="play" size={15} />
            <span>{t('quizDetail.configureAndStart')}</span>
          </button>
        </div>
      </div>

      {/* En-tête du QCM */}
      <section className="card stack-md">
        <div className="row-between" style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 'var(--space-3)' }}>
          <div className="stack-xs" style={{ flex: 1, minWidth: '240px' }}>
            <span className="section-eyebrow">{t('quizDetail.title')}</span>
            <h1 style={{ margin: 0, fontSize: 'var(--text-2xl)' }}>{quiz.title}</h1>
            {quiz.description && (
              <p className="muted text-sm" style={{ margin: 0 }}>
                {quiz.description}
              </p>
            )}
          </div>

          <div className="row-wrap">
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => onExport(quiz, 'json')}
            >
              .json
            </button>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => onExport(quiz, 'markdown')}
            >
              .md
            </button>
            {hasMedia && (
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() => onExport(quiz, 'zip')}
              >
                .zip
              </button>
            )}
            <button
              type="button"
              className="btn btn--danger btn--sm"
              onClick={() => onDelete(quiz)}
            >
              <AppIcon name="trash" size={14} />
              <span>{t('common.delete')}</span>
            </button>
          </div>
        </div>

        <div className="row-wrap">
          <span className="badge badge--accent">
            <AppIcon name="folder" size={12} />
            <span>{folderLabel}</span>
          </span>
          <span className="badge">
            {quiz.questions.length === 1
              ? t('common.questionCountOne')
              : t('common.questionsCount', { count: quiz.questions.length })}
          </span>
          <span className="badge">
            {t('library.attemptsCount', { count: attempts.length })}
          </span>
        </div>
      </section>

      {/* Métriques & Graphique évolutif */}
      <div className="stats-summary-grid">
        <div className="card stack-xs">
          <span className="text-xs muted">{t('quizDetail.bestScore')}</span>
          <strong style={{ fontSize: 'var(--text-2xl)' }}>
            {bestPct !== null ? `${bestPct}%` : '—'}
          </strong>
        </div>
        <div className="card stack-xs">
          <span className="text-xs muted">{t('quizDetail.averageScore')}</span>
          <strong style={{ fontSize: 'var(--text-2xl)' }}>
            {avgPct !== null ? `${avgPct}%` : '—'}
          </strong>
        </div>
        <div className="card stack-xs">
          <span className="text-xs muted">{t('stats.attemptsCol')}</span>
          <strong style={{ fontSize: 'var(--text-2xl)' }}>{attempts.length}</strong>
        </div>
      </div>

      <section className="card stack-sm">
        <h2 className="config-section-title">{t('results.historyTitle')}</h2>
        <ScoreHistoryChart attempts={sortedAsc} />
      </section>

      {/* Liste des tentatives avec bouton de relance des erreurs par tentative */}
      {sortedDesc.length > 0 && (
        <section className="card stack-md">
          <h2 className="config-section-title">{t('quizDetail.attemptsListTitle')}</h2>
          <div style={{ overflowX: 'auto' }}>
            <table className="matrix-table">
              <thead>
                <tr>
                  <th>{t('historyModal.date')}</th>
                  <th>{t('historyModal.mode')}</th>
                  <th>{t('historyModal.score')}</th>
                  <th>{t('historyModal.duration')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sortedDesc.map((att) => {
                  const missed = getMissedQuestionIds(att);
                  return (
                    <tr key={att.id}>
                      <td>{new Date(att.createdAt).toLocaleString()}</td>
                      <td>
                        {att.correctionMode === 'exam'
                          ? t('config.examMode')
                          : t('config.trainingMode')}
                      </td>
                      <td>
                        <strong>
                          {att.rawScore} / {att.maxScore}
                        </strong>{' '}
                        ({Math.round(att.percentage)}%)
                      </td>
                      <td>{att.durationSeconds}s</td>
                      <td style={{ textAlign: 'right' }}>
                        {missed.length > 0 ? (
                          <button
                            type="button"
                            className="btn btn--secondary btn--sm"
                            onClick={() => onRetryMissed(quiz, missed)}
                          >
                            <AppIcon name="rotateCcw" size={13} />
                            <span>
                              {t('quizDetail.retryAttemptErrors', {
                                count: missed.length,
                              })}
                            </span>
                          </button>
                        ) : (
                          <span className="badge badge--success">
                            {t('quizDetail.allCorrectAttempt')}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Aperçu des questions */}
      <section className="card stack-md">
        <h2 className="config-section-title">
          {t('quizDetail.questionsPreviewTitle', { count: quiz.questions.length })}
        </h2>
        <div className="stack-xs">
          {quiz.questions.map((q, idx) => (
            <div key={q.id} className="detail-question-row">
              <span className="badge">#{idx + 1}</span>
              <span className="detail-question-prompt">
                {q.prompt.replace(/\s+/g, ' ').slice(0, 130)}
                {q.prompt.length > 130 ? '…' : ''}
              </span>
              <span className="badge badge--accent">
                {t('common.pointsCount', { points: q.points })}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
