import type { Attempt, Quiz } from '../../domain/models/quiz';
import { useI18n } from '../hooks/useI18n';
import { Modal } from './Modal';
import { ScoreHistoryChart } from './ScoreHistoryChart';

interface HistoryModalProps {
  quiz: Quiz | null;
  attempts: Attempt[];
  onClose: () => void;
  onClearHistory: (quizId: string) => Promise<void>;
}

export function HistoryModal({
  quiz,
  attempts,
  onClose,
  onClearHistory,
}: HistoryModalProps) {
  const { t } = useI18n();

  return (
    <Modal
      open={Boolean(quiz)}
      title={t('historyModal.title', { title: quiz?.title ?? '' })}
      onClose={onClose}
    >
      {quiz && (
        <div className="stack-md">
          <ScoreHistoryChart attempts={attempts} />
          {attempts.length > 0 && (
            <>
              <div style={{ overflowX: 'auto' }}>
                <table className="matrix-table">
                  <thead>
                    <tr>
                      <th>{t('historyModal.date')}</th>
                      <th>{t('historyModal.mode')}</th>
                      <th>{t('historyModal.score')}</th>
                      <th>{t('historyModal.duration')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...attempts].reverse().map((att) => (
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
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="row" style={{ justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn--danger btn--sm"
                  onClick={async () => {
                    if (!window.confirm(t('historyModal.clearConfirm'))) return;
                    await onClearHistory(quiz.id);
                  }}
                >
                  {t('historyModal.clearHistory')}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
