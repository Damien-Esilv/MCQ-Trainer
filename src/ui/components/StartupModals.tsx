import type { SessionDraft } from '../../storage/sessionDraftRepository';
import type { AppUpdaterState } from '../hooks/useAppUpdater';
import { useI18n } from '../hooks/useI18n';
import { AppIcon } from './AppIcon';
import { Modal } from './Modal';

interface StartupModalsProps {
  draft: SessionDraft | null;
  onResumeDraft: (draft: SessionDraft) => void;
  onDiscardDraft: () => Promise<void>;
  updater: AppUpdaterState;
  allowUpdateModal: boolean;
}

function formatRemaining(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function StartupModals({
  draft,
  onResumeDraft,
  onDiscardDraft,
  updater,
  allowUpdateModal,
}: StartupModalsProps) {
  const { t } = useI18n();

  const answeredCount = draft ? Object.keys(draft.session.answers).length : 0;
  const totalQuestions = draft ? draft.session.questions.length : 0;

  return (
    <>
      <Modal
        open={Boolean(draft)}
        title={t('sessionResume.title')}
        onClose={() => void onDiscardDraft()}
        maxWidth="460px"
      >
        {draft && (
          <div className="stack-md">
            <p className="muted text-sm" style={{ margin: 0 }}>
              {t('sessionResume.subtitle')}
            </p>
            <div className="card stack-xs" style={{ backgroundColor: 'var(--color-bg)' }}>
              <strong>{draft.quiz.title}</strong>
              <span className="text-xs muted">
                {t('sessionResume.progressInfo', {
                  current: draft.session.currentIndex + 1,
                  total: totalQuestions,
                  answered: answeredCount,
                })}
              </span>
              {draft.session.settings.timerMode !== 'none' && draft.remainingSeconds > 0 && (
                <span className="text-xs muted">
                  {t('sessionResume.remainingTime', {
                    time: formatRemaining(draft.remainingSeconds),
                  })}
                </span>
              )}
              <span className="text-xs muted">
                {new Date(draft.savedAt).toLocaleString()}
              </span>
            </div>

            <div className="row" style={{ justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => void onDiscardDraft()}
              >
                {t('sessionResume.discardBtn')}
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => onResumeDraft(draft)}
              >
                <AppIcon name="play" size={14} />
                <span>{t('sessionResume.resumeBtn')}</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={
          allowUpdateModal &&
          !draft &&
          updater.modalOpen &&
          (updater.status === 'available' ||
            updater.status === 'downloading' ||
            updater.status === 'restarting')
        }
        title={t('updates.modalTitle')}
        onClose={updater.closeUpdateModal}
        maxWidth="440px"
      >
        <div className="stack-md">
          <p className="text-sm" style={{ margin: 0 }}>
            {updater.status === 'downloading'
              ? updater.progressPercent !== null
                ? t('updates.downloadingPercent', { percent: updater.progressPercent })
                : t('updates.downloading')
              : updater.status === 'restarting'
              ? t('updates.restarting')
              : t('updates.availableBanner', { version: updater.availableVersion ?? '' })}
          </p>

          <div className="row" style={{ justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
            {updater.status === 'available' && (
              <>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={updater.closeUpdateModal}
                >
                  {t('updates.later')}
                </button>
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={() => void updater.installUpdate()}
                >
                  <AppIcon name="download" size={14} />
                  <span>{t('updates.installAndRestart')}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </Modal>
    </>
  );
}
