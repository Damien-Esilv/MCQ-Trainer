import { useMemo } from 'react';
import { flattenFolderTree, getDescendantFolderIds, getFolderPathLabel } from '../../domain/folderTree';
import type { Attempt, Folder, Quiz } from '../../domain/models/quiz';
import { AppIcon } from '../components/AppIcon';
import { ScoreHistoryChart } from '../components/ScoreHistoryChart';
import { useI18n } from '../hooks/useI18n';

interface StatsViewProps {
  quizzes: Quiz[];
  folders: Folder[];
  attempts: Attempt[];
  onOpenQuizDetail: (quiz: Quiz) => void;
  onReviewAttempt?: (quiz: Quiz, attempt: Attempt) => void;
}

export function StatsView({
  quizzes,
  folders,
  attempts,
  onOpenQuizDetail,
  onReviewAttempt,
}: StatsViewProps) {
  const { t } = useI18n();

  const chronologicalAttempts = useMemo(
    () => [...attempts].sort((a, b) => a.createdAt - b.createdAt),
    [attempts]
  );

  const totalStudySeconds = useMemo(
    () => attempts.reduce((acc, a) => acc + a.durationSeconds, 0),
    [attempts]
  );

  const globalAverage = useMemo(() => {
    if (attempts.length === 0) return null;
    const sum = attempts.reduce((acc, a) => acc + a.percentage, 0);
    return Math.round(sum / attempts.length);
  }, [attempts]);

  const quizRows = useMemo(() => {
    return quizzes.map((quiz) => {
      const qAttempts = chronologicalAttempts.filter((a) => a.quizId === quiz.id);
      const best =
        qAttempts.length > 0
          ? Math.round(Math.max(...qAttempts.map((a) => a.percentage)))
          : null;
      const last =
        qAttempts.length > 0
          ? Math.round(qAttempts[qAttempts.length - 1].percentage)
          : null;
      const avg =
        qAttempts.length > 0
          ? Math.round(
              qAttempts.reduce((acc, a) => acc + a.percentage, 0) / qAttempts.length
            )
          : null;
      const folderName =
        getFolderPathLabel(folders, quiz.folderId) ?? t('library.uncategorized');
      return { quiz, folderName, count: qAttempts.length, best, last, avg };
    });
  }, [quizzes, folders, chronologicalAttempts, t]);

  const folderRows = useMemo(() => {
    const flat = flattenFolderTree(folders);
    return flat.map((node) => {
      const ids = getDescendantFolderIds(folders, node.folder.id);
      const folderQuizIds = new Set(
        quizzes.filter((q) => q.folderId && ids.has(q.folderId)).map((q) => q.id)
      );
      const fAttempts = chronologicalAttempts.filter((a) => folderQuizIds.has(a.quizId));
      const avg =
        fAttempts.length > 0
          ? Math.round(
              fAttempts.reduce((acc, a) => acc + a.percentage, 0) / fAttempts.length
            )
          : null;
      return {
        node,
        quizCount: folderQuizIds.size,
        attemptCount: fAttempts.length,
        avg,
      };
    });
  }, [folders, quizzes, chronologicalAttempts]);

  const mins = Math.floor(totalStudySeconds / 60);
  const secs = totalStudySeconds % 60;

  return (
    <div className="stack-lg animate-fade-in">
      <h1 style={{ margin: 0, fontSize: 'var(--text-2xl)', letterSpacing: '-0.02em' }}>
        {t('stats.title')}
      </h1>

      <div className="stats-summary-grid">
        <div className="card stack-xs">
          <span className="text-xs muted">{t('stats.totalQuizzes')}</span>
          <strong style={{ fontSize: 'var(--text-2xl)' }}>{quizzes.length}</strong>
        </div>
        <div className="card stack-xs">
          <span className="text-xs muted">{t('stats.totalAttempts')}</span>
          <strong style={{ fontSize: 'var(--text-2xl)' }}>{attempts.length}</strong>
        </div>
        <div className="card stack-xs">
          <span className="text-xs muted">{t('stats.averageScore')}</span>
          <strong style={{ fontSize: 'var(--text-2xl)' }}>
            {globalAverage !== null ? `${globalAverage}%` : '—'}
          </strong>
        </div>
        <div className="card stack-xs">
          <span className="text-xs muted">{t('stats.totalTime')}</span>
          <strong style={{ fontSize: 'var(--text-2xl)' }}>
            {mins}m {secs}s
          </strong>
        </div>
      </div>

      {attempts.length === 0 ? (
        <div className="card">
          <p className="muted" style={{ margin: 0 }}>
            {t('stats.empty')}
          </p>
        </div>
      ) : (
        <>
          <section className="card folder-progress-card stack-xs">
            <h2 className="config-section-title">{t('stats.globalProgression')}</h2>
            <ScoreHistoryChart
              attempts={chronologicalAttempts}
              compact
              fullWidth
              onSelectAttempt={(att) => {
                const quiz = quizzes.find((q) => q.id === att.quizId);
                if (quiz && onReviewAttempt) {
                  onReviewAttempt(quiz, att);
                } else if (quiz) {
                  onOpenQuizDetail(quiz);
                }
              }}
            />
          </section>

          {folderRows.length > 0 && (
            <section className="card stack-md">
              <h2 className="config-section-title">{t('stats.perFolderTitle')}</h2>
              <div style={{ overflowX: 'auto' }}>
                <table className="matrix-table">
                  <thead>
                    <tr>
                      <th>{t('stats.folderCol')}</th>
                      <th>{t('stats.quizCol')}</th>
                      <th>{t('stats.attemptsCol')}</th>
                      <th>{t('stats.avgCol')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {folderRows.map(({ node, quizCount, attemptCount, avg }) => (
                      <tr key={node.folder.id}>
                        <td>{node.pathLabel}</td>
                        <td>{quizCount}</td>
                        <td>{attemptCount}</td>
                        <td>{avg !== null ? `${avg}%` : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="card stack-md">
            <h2 className="config-section-title">{t('stats.perQuizTitle')}</h2>
            <div style={{ overflowX: 'auto' }}>
              <table className="matrix-table">
                <thead>
                  <tr>
                    <th>{t('stats.quizCol')}</th>
                    <th>{t('stats.folderCol')}</th>
                    <th>{t('stats.attemptsCol')}</th>
                    <th>{t('stats.bestCol')}</th>
                    <th>{t('stats.lastCol')}</th>
                    <th>{t('stats.avgCol')}</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {quizRows.map((row) => (
                    <tr key={row.quiz.id}>
                      <td>
                        <strong>{row.quiz.title}</strong>
                      </td>
                      <td>{row.folderName}</td>
                      <td>{row.count}</td>
                      <td>{row.best !== null ? `${row.best}%` : '—'}</td>
                      <td>{row.last !== null ? `${row.last}%` : '—'}</td>
                      <td>{row.avg !== null ? `${row.avg}%` : '—'}</td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="btn btn--secondary btn--sm"
                          onClick={() => onOpenQuizDetail(row.quiz)}
                        >
                          <AppIcon name="info" size={13} />
                          <span>{t('stats.openDetail')}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
