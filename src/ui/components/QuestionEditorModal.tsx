import { useEffect, useState } from 'react';
import type { Question } from '../../domain/models/quiz';
import { validateQuestion } from '../../domain/validators/quizValidator';
import { generateId } from '../../storage/tauriStore';
import { useI18n } from '../hooks/useI18n';
import { AppIcon } from './AppIcon';
import { Modal } from './Modal';
import { RichContent } from './RichContent';

interface QuestionEditorModalProps {
  question: Question | null;
  mediaUrls?: Record<string, string>;
  onClose: () => void;
  onSave: (updated: Question) => Promise<void>;
}

export function QuestionEditorModal({
  question,
  mediaUrls,
  onClose,
  onSave,
}: QuestionEditorModalProps) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<Question | null>(null);
  const [previewPrompt, setPreviewPrompt] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(question ? (structuredClone(question) as Question) : null);
    setPreviewPrompt(false);
    setError(null);
  }, [question]);

  if (!draft) return null;

  const handleSave = async () => {
    const issues = validateQuestion(draft);
    if (issues.length > 0) {
      setError(issues[0].message);
      return;
    }
    setSaving(true);
    try {
      await onSave(draft);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={Boolean(question)} title={t('editor.title')} onClose={onClose} maxWidth="720px">
      <div className="stack-md">
        {error && <div className="alert-banner alert-banner--error text-sm">{error}</div>}

        <div className="row-between" style={{ gap: 'var(--space-2)' }}>
          <span className="text-sm" style={{ fontWeight: 600 }}>
            {t('editor.promptLabel')}
          </span>
          <div className="tabs">
            <button
              type="button"
              className={`tab-btn ${!previewPrompt ? 'tab-btn--active' : ''}`}
              onClick={() => setPreviewPrompt(false)}
            >
              {t('editor.editToggle')}
            </button>
            <button
              type="button"
              className={`tab-btn ${previewPrompt ? 'tab-btn--active' : ''}`}
              onClick={() => setPreviewPrompt(true)}
            >
              {t('editor.previewToggle')}
            </button>
          </div>
        </div>

        {previewPrompt ? (
          <div className="card" style={{ backgroundColor: 'var(--color-bg)' }}>
            <RichContent content={draft.prompt} mediaUrls={mediaUrls} />
          </div>
        ) : (
          <textarea
            className="textarea"
            rows={4}
            value={draft.prompt}
            onChange={(e) => setDraft({ ...draft, prompt: e.target.value })}
          />
        )}

        <label className="stack-xs text-sm" style={{ maxWidth: '160px' }}>
          <span style={{ fontWeight: 600 }}>{t('editor.pointsLabel')}</span>
          <input
            type="number"
            min={0.25}
            step={0.25}
            className="input"
            value={draft.points}
            onChange={(e) => {
              const val = Number(e.target.value);
              setDraft({ ...draft, points: Number.isFinite(val) ? val : 1 });
            }}
          />
        </label>

        {(draft.type === 'single' || draft.type === 'multiple') && (
          <div className="stack-xs">
            <div className="row-between">
              <span className="text-sm" style={{ fontWeight: 600 }}>
                {t('editor.optionsLabel')}
              </span>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={() =>
                  setDraft({
                    ...draft,
                    options: [...draft.options, { id: generateId('opt'), text: '' }],
                  })
                }
              >
                <AppIcon name="plus" size={13} />
                <span>{t('editor.addOption')}</span>
              </button>
            </div>
            {draft.options.map((opt, idx) => {
              const isCorrect = draft.correctOptionIds.includes(opt.id);
              return (
                <div
                  key={opt.id}
                  className="row"
                  style={{ gap: 'var(--space-2)', alignItems: 'center' }}
                >
                  <input
                    type={draft.type === 'single' ? 'radio' : 'checkbox'}
                    name={`correct-${draft.id}`}
                    checked={isCorrect}
                    aria-label={t('editor.correctMark')}
                    onChange={() => {
                      if (draft.type === 'single') {
                        setDraft({ ...draft, correctOptionIds: [opt.id] });
                      } else {
                        const next = isCorrect
                          ? draft.correctOptionIds.filter((id) => id !== opt.id)
                          : [...draft.correctOptionIds, opt.id];
                        setDraft({ ...draft, correctOptionIds: next });
                      }
                    }}
                  />
                  <input
                    type="text"
                    className="input"
                    value={opt.text}
                    onChange={(e) => {
                      const nextOpts = draft.options.map((o, i) =>
                        i === idx ? { ...o, text: e.target.value } : o
                      );
                      setDraft({ ...draft, options: nextOpts });
                    }}
                  />
                  <label className="row text-xs muted" style={{ whiteSpace: 'nowrap', gap: '4px' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(opt.pinToBottom)}
                      onChange={(e) => {
                        const nextOpts = draft.options.map((o, i) =>
                          i === idx ? { ...o, pinToBottom: e.target.checked || undefined } : o
                        );
                        setDraft({ ...draft, options: nextOpts });
                      }}
                    />
                    <span>{t('editor.pinBottom')}</span>
                  </label>
                  {draft.options.length > 2 && (
                    <button
                      type="button"
                      className="btn btn--ghost btn--icon-sm"
                      aria-label={t('common.delete')}
                      onClick={() => {
                        const nextOpts = draft.options.filter((o) => o.id !== opt.id);
                        if (draft.type === 'single') {
                          const remainingCorrect = draft.correctOptionIds[0] === opt.id ? nextOpts[0].id : draft.correctOptionIds[0];
                          setDraft({
                            ...draft,
                            options: nextOpts,
                            correctOptionIds: [remainingCorrect],
                          });
                        } else {
                          setDraft({
                            ...draft,
                            options: nextOpts,
                            correctOptionIds: draft.correctOptionIds.filter((id) => id !== opt.id),
                          });
                        }
                      }}
                    >
                      <AppIcon name="trash" size={14} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {draft.type === 'ordering' && (
          <div className="stack-xs">
            <span className="text-sm" style={{ fontWeight: 600 }}>
              {t('editor.optionsLabel')}
            </span>
            {draft.items.map((item, idx) => (
              <div key={item.id} className="row" style={{ gap: 'var(--space-2)' }}>
                <span className="badge">{idx + 1}</span>
                <input
                  type="text"
                  className="input"
                  value={item.text}
                  onChange={(e) => {
                    const nextItems = draft.items.map((it, i) =>
                      i === idx ? { ...it, text: e.target.value } : it
                    );
                    setDraft({
                      ...draft,
                      items: nextItems,
                      correctOrder: nextItems.map((it) => it.id),
                    });
                  }}
                />
                <button
                  type="button"
                  className="btn btn--secondary btn--icon-sm"
                  disabled={idx === 0}
                  onClick={() => {
                    const next = [...draft.items];
                    [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                    setDraft({ ...draft, items: next, correctOrder: next.map((i) => i.id) });
                  }}
                >
                  <AppIcon name="arrowUp" size={13} />
                </button>
                <button
                  type="button"
                  className="btn btn--secondary btn--icon-sm"
                  disabled={idx === draft.items.length - 1}
                  onClick={() => {
                    const next = [...draft.items];
                    [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                    setDraft({ ...draft, items: next, correctOrder: next.map((i) => i.id) });
                  }}
                >
                  <AppIcon name="arrowDown" size={13} />
                </button>
              </div>
            ))}
          </div>
        )}

        {draft.type === 'cloze' && (
          <div className="stack-sm">
            {Object.entries(draft.blanks).map(([blankId, blank]) => (
              <div key={blankId} className="card stack-xs" style={{ backgroundColor: 'var(--color-bg)' }}>
                <strong className="text-xs">{`{{${blankId}}}`}</strong>
                {blank.options.map((opt, idx) => (
                  <div key={idx} className="row" style={{ gap: 'var(--space-2)' }}>
                    <input
                      type="radio"
                      name={`cloze-${draft.id}-${blankId}`}
                      checked={blank.correctOption === opt}
                      onChange={() =>
                        setDraft({
                          ...draft,
                          blanks: {
                            ...draft.blanks,
                            [blankId]: { ...blank, correctOption: opt },
                          },
                        })
                      }
                    />
                    <input
                      type="text"
                      className="input"
                      value={opt}
                      onChange={(e) => {
                        const wasCorrect = blank.correctOption === opt;
                        const nextOpts = blank.options.map((o, i) =>
                          i === idx ? e.target.value : o
                        );
                        setDraft({
                          ...draft,
                          blanks: {
                            ...draft.blanks,
                            [blankId]: {
                              options: nextOpts,
                              correctOption: wasCorrect ? e.target.value : blank.correctOption,
                            },
                          },
                        });
                      }}
                    />
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}

        <label className="stack-xs text-sm">
          <span style={{ fontWeight: 600 }}>{t('editor.explanationLabel')}</span>
          <textarea
            className="textarea"
            rows={3}
            value={draft.explanation ?? ''}
            onChange={(e) => setDraft({ ...draft, explanation: e.target.value || undefined })}
          />
        </label>

        <div className="row" style={{ justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={saving}
            onClick={() => void handleSave()}
          >
            {t('common.save')}
          </button>
        </div>
      </div>
    </Modal>
  );
}
