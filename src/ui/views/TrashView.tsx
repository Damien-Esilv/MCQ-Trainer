import { ASSETS } from '../../assets/assets.registry';
import type { TrashedQuiz } from '../../storage/tauriStore';
import { AppIcon } from '../components/AppIcon';
import { useI18n } from '../hooks/useI18n';

interface TrashViewProps {
  items: TrashedQuiz[];
  onRestore: (id: string) => Promise<void>;
  onDeleteForever: (id: string, title: string) => Promise<void>;
  onEmptyTrash: () => Promise<void>;
}

export function TrashView({
  items,
  onRestore,
  onDeleteForever,
  onEmptyTrash,
}: TrashViewProps) {
  const { t } = useI18n();
  const now = Date.now();

  return (
    <div className="stack-lg animate-fade-in">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-3)' }}>
        <div className="stack-xs">
          <h1 style={{ margin: 0, fontSize: 'var(--text-2xl)', letterSpacing: '-0.02em' }}>
            {t('trash.title')}
          </h1>
          <p className="muted text-sm" style={{ margin: 0 }}>
            {t('trash.subtitle')}
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            className="btn btn--danger"
            onClick={() => void onEmptyTrash()}
          >
            <AppIcon name="trash" size={15} />
            <span>{t('trash.emptyTrash')}</span>
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="card empty-state-card">
          <img src={ASSETS.illustrations.emptyFolder} alt="" className="empty-state-img" />
          <h2 style={{ margin: '0 0 var(--space-2) 0', fontSize: 'var(--text-lg)' }}>
            {t('trash.emptyTitle')}
          </h2>
          <p className="muted text-sm" style={{ margin: 0 }}>
            {t('trash.emptyDescription')}
          </p>
        </div>
      ) : (
        <div className="stack-sm">
          {items.map((item) => {
            const daysLeft = Math.max(
              1,
              Math.ceil((item.expiresAt - now) / (24 * 60 * 60 * 1000))
            );
            return (
              <article key={item.id} className="card">
                <div
                  className="row-between"
                  style={{ flexWrap: 'wrap', gap: 'var(--space-3)' }}
                >
                  <div className="stack-xs" style={{ flex: 1, minWidth: '220px' }}>
                    <strong style={{ fontSize: 'var(--text-lg)' }}>
                      {item.quiz.title}
                    </strong>
                    <div className="row-wrap text-xs muted">
                      <span>
                        {t('trash.deletedOn', {
                          date: new Date(item.deletedAt).toLocaleDateString(),
                        })}
                      </span>
                      <span className="badge badge--warning">
                        {t('trash.daysLeft', { days: daysLeft })}
                      </span>
                      <span className="badge">
                        {t('common.questionsCount', {
                          count: item.quiz.questions.length,
                        })}
                      </span>
                      {item.attempts.length > 0 && (
                        <span className="badge">
                          {t('library.attemptsCount', { count: item.attempts.length })}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="row-wrap">
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => void onRestore(item.id)}
                    >
                      <AppIcon name="rotateCcw" size={14} />
                      <span>{t('trash.restore')}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn--danger btn--sm"
                      onClick={() => void onDeleteForever(item.id, item.quiz.title)}
                    >
                      <AppIcon name="trash" size={14} />
                      <span>{t('trash.deleteForever')}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
