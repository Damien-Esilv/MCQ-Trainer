import { useMemo, useState } from 'react';
import { getMissedQuestionIds, isFullAttempt } from '../../domain/engine/quizEngine';
import {
  computeQuestionWeakSpots,
  getRecurringWeakQuestionIds,
} from '../../domain/engine/weakSpots';
import { getFolderPathLabel } from '../../domain/folderTree';
import type { Attempt, Folder, Question, Quiz } from '../../domain/models/quiz';
import { AppIcon } from '../components/AppIcon';
import { QuizQuestionPreviewList } from '../components/QuizQuestionPreviewList';
import { ScoreHistoryChart } from '../components/ScoreHistoryChart';
import { useI18n } from '../hooks/useI18n';
import { getScoreBadgeClass } from '../utils/scoreBadge';

interface QuizDetailViewProps {
  quiz: Quiz;
  folders: Folder[];
  attempts: Attempt[];
  onBack: () => void;
  onConfigure: (quiz: Quiz) => void;
  onRetryMissed: (quiz: Quiz, questionIds: string[]) => void;
  onReviewAttempt: (quiz: Quiz, attempt: Attempt) => void;
  onExport: (quiz: Quiz, format: 'json' | 'markdown' | 'zip') => void;
  onToggleFavorite: (quiz: Quiz) => Promise<void>;
  onUpdateQuestion: (quiz: Quiz, updatedQuestion: Question) => Promise<void>;
  onDelete: (quiz: Quiz) => void;
}

export function QuizDetailView({
  quiz,
  folders,
  attempts,
  onBack,
  onConfigure,
  onRetryMissed,
  onReviewAttempt,
  onExport,
  onToggleFavorite,
  onUpdateQuestion,
  onDelete,
}: QuizDetailViewProps) {
  const { t } = useI18n();
  const [chartScope, setChartScope] = useState<'all' | 'full'>('all');

  const sortedAsc = useMemo(
    () => [...attempts].sort((a, b) => a.createdAt - b.createdAt),
    [attempts]
  );
  const sortedDesc = useMemo(() => [...sortedAsc].reverse(), [sortedAsc]);

  const fullAttemptsAsc = useMemo(
    () => sortedAsc.filter((a) => isFullAttempt(a, quiz.questions.length)),
    [sortedAsc, quiz.questions.length]
  );

  const displayedChartAttempts = chartScope === 'full' ? fullAttemptsAsc : sortedAsc;

  const weakStats = useMemo(
    () => computeQuestionWeakSpots(quiz, attempts),
    [quiz, attempts]
  );
  const recurringWeakIds = useMemo(
    () => getRecurringWeakQuestionIds(quiz, attempts),
    [quiz, attempts]
  );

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
        <div
          className="row-between"
          style={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 'var(--space-3)' }}
        >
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
              className={`btn btn--secondary btn--sm favorite-star-btn ${
                quiz.isFavorite ? 'favorite-star-btn--active' : ''
              }`}
              onClick={() => void onToggleFavorite(quiz)}
              aria-label={quiz.isFavorite ? t('library.favoriteRemove') : t('library.favoriteAdd')}
              title={quiz.isFavorite ? t('library.favoriteRemove') : t('library.favoriteAdd')}
            >
              <AppIcon name="star" size={14} filled={Boolean(quiz.isFavorite)} />
              <span>
                {quiz.isFavorite ? t('library.favoriteRemove') : t('library.favoriteAdd')}
              </span>
            </button>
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
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          <h2 className="config-section-title">{t('results.historyTitle')}</h2>
          {sortedAsc.length > 0 && (
            <div className="tabs">
              <button
                type="button"
                className={`tab-btn ${chartScope === 'all' ? 'tab-btn--active' : ''}`}
                onClick={() => setChartScope('all')}
              >
                {t('quizDetail.chartFilterAll', { count: sortedAsc.length })}
              </button>
              <button
                type="button"
                className={`tab-btn ${chartScope === 'full' ? 'tab-btn--active' : ''}`}
                onClick={() => setChartScope('full')}
              >
                {t('quizDetail.chartFilterFull', { count: fullAttemptsAsc.length })}
              </button>
            </div>
          )}
        </div>
        <ScoreHistoryChart
          attempts={displayedChartAttempts}
          fullWidth
          onSelectAttempt={(att) => onReviewAttempt(quiz, att)}
        />
      </section>

      {recurringWeakIds.length > 0 && (
        <section className="card row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-3)' }}>
          <div className="stack-xs">
            <h2 className="config-section-title">
              {t('quizDetail.weakSpotsTitle', { count: recurringWeakIds.length })}
            </h2>
            <p className="muted text-xs" style={{ margin: 0 }}>
              {t('quizDetail.weakSpotsHint')}
            </p>
          </div>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => onRetryMissed(quiz, recurringWeakIds)}
          >
            <AppIcon name="rotateCcw" size={14} />
            <span>
              {t('quizDetail.practiceWeakSpots', { count: recurringWeakIds.length })}
            </span>
          </button>
        </section>
      )}

      {/* Liste des tentatives cliquables pour revue directe ou relance des erreurs */}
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
                  const full = isFullAttempt(att, quiz.questions.length);
                  return (
                    <tr
                      key={att.id}
                      className="attempt-row-clickable attempt-row-singleline"
                      onClick={() => onReviewAttempt(quiz, att)}
                    >
                      <td className="attempt-cell-nowrap">
                        {new Date(att.createdAt).toLocaleString(undefined, {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </td>
                      <td className="attempt-cell-nowrap">
                        <div className="attempt-inline-group">
                          <span>
                            {att.correctionMode === 'exam'
                              ? t('nav.examShort')
                              : t('nav.trainingShort')}
                          </span>
                          <span className="badge">
                            {full
                              ? t('quizDetail.sessionTypeFull', {
                                  count: att.questionIds.length,
                                })
                              : t('quizDetail.sessionTypeSubset', {
                                  count: att.questionIds.length,
                                })}
                          </span>
                        </div>
                      </td>
                      <td className="attempt-cell-nowrap">
                        <div className="attempt-inline-group">
                          <strong>
                            {att.rawScore} / {att.maxScore}
                          </strong>
                          <span className={`badge ${getScoreBadgeClass(att.percentage)}`}>
                            {Math.round(att.percentage)}%
                          </span>
                        </div>
                      </td>
                      <td className="attempt-cell-nowrap">{att.durationSeconds}s</td>
                      <td
                        className="attempt-cell-nowrap"
                        style={{ textAlign: 'right' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div
                          className="attempt-inline-group"
                          style={{ justifyContent: 'flex-end' }}
                        >
                          <button
                            type="button"
                            className="btn btn--secondary btn--sm"
                            onClick={() => onReviewAttempt(quiz, att)}
                          >
                            <AppIcon name="eye" size={13} />
                            <span>{t('quizDetail.reviewAttempt')}</span>
                          </button>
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
                            <span className="badge badge--success-strong">
                              {t('quizDetail.allCorrectAttempt')}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <QuizQuestionPreviewList
        quiz={quiz}
        weakStats={weakStats}
        onUpdateQuestion={(updated) => onUpdateQuestion(quiz, updated)}
      />
    </div>
  );
}
