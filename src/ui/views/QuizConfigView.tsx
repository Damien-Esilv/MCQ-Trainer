import { useState } from 'react';
import { DEFAULT_SESSION_SETTINGS } from '../../config/defaults.config';
import type { Quiz, SessionSettings } from '../../domain/models/quiz';
import { canUseSingleCardinality } from '../../domain/validators/quizValidator';
import { AppIcon } from '../components/AppIcon';
import { useI18n } from '../hooks/useI18n';

interface QuizConfigViewProps {
  quiz: Quiz;
  initialSettings?: SessionSettings;
  onBack: () => void;
  onStart: (settings: SessionSettings) => void;
}

export function QuizConfigView({
  quiz,
  initialSettings,
  onBack,
  onStart,
}: QuizConfigViewProps) {
  const { t } = useI18n();
  const singleCompatible = canUseSingleCardinality(quiz.questions);

  const [settings, setSettings] = useState<SessionSettings>(() => {
    const base = initialSettings ?? DEFAULT_SESSION_SETTINGS;
    const merged: SessionSettings = {
      ...base,
      ...quiz.defaultSettings,
      negativeMarking: {
        ...base.negativeMarking,
        ...quiz.defaultSettings?.negativeMarking,
      },
      questionLimit: null,
    };
    if (!singleCompatible && merged.cardinalityMode === 'force-single') {
      merged.cardinalityMode = 'per-question';
    }
    return merged;
  });

  const updateNegative = <K extends keyof SessionSettings['negativeMarking']>(
    key: K,
    val: SessionSettings['negativeMarking'][K]
  ) => {
    setSettings((prev) => ({
      ...prev,
      negativeMarking: {
        ...prev.negativeMarking,
        [key]: val,
      },
    }));
  };

  return (
    <div className="stack-lg animate-fade-in" style={{ maxWidth: '840px', margin: '0 auto' }}>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-3)' }}>
        <button type="button" className="btn btn--secondary" onClick={onBack}>
          <AppIcon name="arrowLeft" size={15} />
          <span>{t('common.back')}</span>
        </button>
        <button
          type="button"
          className="btn btn--primary btn--practice"
          onClick={() => onStart(settings)}
        >
          <span className="btn-content">
            <AppIcon name="play" size={15} />
            <span>{t('config.startSession')}</span>
          </span>
        </button>
      </div>

      <div className="card stack-xs">
        <span className="section-eyebrow">{t('config.title')}</span>
        <h1 style={{ margin: 0, fontSize: 'var(--text-2xl)' }}>{quiz.title}</h1>
        {quiz.description && (
          <p className="muted text-sm" style={{ margin: 0 }}>
            {quiz.description}
          </p>
        )}
        <div className="row-wrap" style={{ marginTop: 'var(--space-2)' }}>
          <span className="badge badge--accent">
            {t('common.questionsCount', { count: quiz.questions.length })}
          </span>
        </div>
      </div>

      <div className="config-grid-2">
        <section className="card stack-md config-card-equal">
          <h2 className="config-section-title">{t('config.correctionMode')}</h2>
          <div className="stack-sm">
            <label className="option-item">
              <input
                type="radio"
                name="correctionMode"
                checked={settings.correctionMode === 'training'}
                onChange={() =>
                  setSettings((p) => ({ ...p, correctionMode: 'training' }))
                }
              />
              <div className="stack-xs">
                <strong>{t('config.trainingMode')}</strong>
                <span className="muted text-xs">{t('config.trainingHint')}</span>
              </div>
            </label>
            <label className="option-item">
              <input
                type="radio"
                name="correctionMode"
                checked={settings.correctionMode === 'exam'}
                onChange={() =>
                  setSettings((p) => ({ ...p, correctionMode: 'exam' }))
                }
              />
              <div className="stack-xs">
                <strong>{t('config.examMode')}</strong>
                <span className="muted text-xs">{t('config.examHint')}</span>
              </div>
            </label>
          </div>
        </section>

        <section className="card stack-md config-card-equal">
          <h2 className="config-section-title">{t('config.cardinalityMode')}</h2>
          <div className="stack-sm">
            <label className="option-item">
              <input
                type="radio"
                name="cardinalityMode"
                checked={settings.cardinalityMode === 'per-question'}
                onChange={() =>
                  setSettings((p) => ({ ...p, cardinalityMode: 'per-question' }))
                }
              />
              <span>{t('config.cardinalityPerQuestion')}</span>
            </label>
            <label className="option-item">
              <input
                type="radio"
                name="cardinalityMode"
                checked={settings.cardinalityMode === 'force-multiple'}
                onChange={() =>
                  setSettings((p) => ({ ...p, cardinalityMode: 'force-multiple' }))
                }
              />
              <span>{t('config.cardinalityMultiple')}</span>
            </label>
            <label
              className="option-item"
              style={{ opacity: singleCompatible ? 1 : 0.55 }}
            >
              <input
                type="radio"
                name="cardinalityMode"
                disabled={!singleCompatible}
                checked={settings.cardinalityMode === 'force-single'}
                onChange={() =>
                  setSettings((p) => ({ ...p, cardinalityMode: 'force-single' }))
                }
              />
              <div className="stack-xs">
                <span>{t('config.cardinalitySingle')}</span>
                {!singleCompatible && (
                  <span className="muted text-xs">
                    {t('config.cardinalitySingleDisabled')}
                  </span>
                )}
              </div>
            </label>
          </div>
        </section>
      </div>

      <div className="config-grid-2">
        <section className="card stack-md config-card-equal">
          <h2 className="config-section-title">{t('config.timerSection')}</h2>
          <div className="stack-sm" style={{ flex: 1 }}>
            <select
              className="select"
              value={settings.timerMode}
              onChange={(e) =>
                setSettings((p) => ({
                  ...p,
                  timerMode: e.target.value as SessionSettings['timerMode'],
                }))
              }
            >
              <option value="none">{t('config.timerNone')}</option>
              <option value="global">{t('config.timerGlobal')}</option>
              <option value="per-question">{t('config.timerPerQuestion')}</option>
            </select>

            {settings.timerMode === 'global' && (
              <div className="config-subfields">
                <label className="field-box text-sm">
                  <span>{t('config.globalDuration')}</span>
                  <input
                    type="number"
                    min={1}
                    max={300}
                    className="input"
                    value={settings.globalTimerMinutes}
                    onChange={(e) =>
                      setSettings((p) => ({
                        ...p,
                        globalTimerMinutes: Math.max(1, Number(e.target.value) || 1),
                      }))
                    }
                  />
                </label>
                <label className="field-box text-sm">
                  <span>{t('config.timerExpireAction')}</span>
                  <select
                    className="select"
                    value={settings.globalTimerAction}
                    onChange={(e) =>
                      setSettings((p) => ({
                        ...p,
                        globalTimerAction: e.target.value as SessionSettings['globalTimerAction'],
                      }))
                    }
                  >
                    <option value="auto-submit">{t('config.timerAutoSubmit')}</option>
                    <option value="visual-alert">{t('config.timerVisualAlert')}</option>
                  </select>
                </label>
              </div>
            )}

            {settings.timerMode === 'per-question' && (
              <label className="field-box text-sm">
                <span>{t('config.perQuestionDuration')}</span>
                <input
                  type="number"
                  min={5}
                  max={600}
                  className="input"
                  value={settings.perQuestionTimerSeconds}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      perQuestionTimerSeconds: Math.max(5, Number(e.target.value) || 15),
                    }))
                  }
                />
              </label>
            )}
          </div>
        </section>

        <section className="card stack-md config-card-equal">
          <h2 className="config-section-title">{t('config.randomSection')}</h2>
          <div className="stack-sm" style={{ flex: 1, justifyContent: 'space-between' }}>
            <div className="stack-sm">
              <label className="row text-sm">
                <input
                  type="checkbox"
                  checked={settings.shuffleQuestions}
                  onChange={(e) =>
                    setSettings((p) => ({ ...p, shuffleQuestions: e.target.checked }))
                  }
                />
                <span>{t('config.shuffleQuestions')}</span>
              </label>
              <label className="row text-sm">
                <input
                  type="checkbox"
                  checked={settings.shuffleOptions}
                  onChange={(e) =>
                    setSettings((p) => ({ ...p, shuffleOptions: e.target.checked }))
                  }
                />
                <span>{t('config.shuffleOptions')}</span>
              </label>
            </div>

            <label className="field-box text-sm">
              <span>{t('config.questionLimit', { max: quiz.questions.length })}</span>
              <input
                type="number"
                min={1}
                max={quiz.questions.length}
                className="input"
                placeholder={t('config.allQuestionsPlaceholder', {
                  max: quiz.questions.length,
                })}
                value={settings.questionLimit ?? ''}
                onChange={(e) => {
                  const raw = e.target.value.trim();
                  if (!raw) {
                    setSettings((p) => ({ ...p, questionLimit: null }));
                  } else {
                    const num = Math.min(
                      quiz.questions.length,
                      Math.max(1, Number(raw) || 1)
                    );
                    setSettings((p) => ({ ...p, questionLimit: num }));
                  }
                }}
              />
            </label>
          </div>
        </section>
      </div>

      <section className="card stack-md">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          <h2 className="config-section-title">{t('config.scoringSection')}</h2>
          <label className="row text-sm" style={{ fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={settings.negativeMarking.enabled}
              onChange={(e) => updateNegative('enabled', e.target.checked)}
            />
            <span>{t('config.enableNegativeMarking')}</span>
          </label>
        </div>

        <div className="scoring-grid">
          <label className="field-box text-sm">
            <span>{t('config.correctPoints')}</span>
            <input
              type="number"
              step="0.25"
              min="0.25"
              className="input"
              value={settings.negativeMarking.correctPoints}
              onChange={(e) =>
                updateNegative('correctPoints', Math.max(0.25, Number(e.target.value) || 1))
              }
            />
          </label>

          <label className="field-box text-sm">
            <span>{t('config.wrongPenalty')}</span>
            <input
              type="number"
              step="0.25"
              min="0"
              disabled={!settings.negativeMarking.enabled}
              className="input"
              value={settings.negativeMarking.wrongPenalty}
              onChange={(e) =>
                updateNegative('wrongPenalty', Math.max(0, Number(e.target.value) || 0))
              }
            />
          </label>

          <label className="field-box text-sm">
            <span>{t('config.unansweredPenalty')}</span>
            <input
              type="number"
              step="0.25"
              min="0"
              disabled={!settings.negativeMarking.enabled}
              className="input"
              value={settings.negativeMarking.unansweredPenalty}
              onChange={(e) =>
                updateNegative(
                  'unansweredPenalty',
                  Math.max(0, Number(e.target.value) || 0)
                )
              }
            />
          </label>

          <label className="field-box text-sm">
            <span>{t('config.multiStrategy')}</span>
            <select
              className="select"
              value={settings.negativeMarking.multiChoiceStrategy}
              onChange={(e) =>
                updateNegative(
                  'multiChoiceStrategy',
                  e.target.value as SessionSettings['negativeMarking']['multiChoiceStrategy']
                )
              }
            >
              <option value="proportional">{t('config.strategyProportional')}</option>
              <option value="all-or-nothing">{t('config.strategyAllOrNothing')}</option>
            </select>
          </label>
        </div>

        <div className="row-wrap text-sm" style={{ gap: 'var(--space-5)' }}>
          <label className="row">
            <input
              type="checkbox"
              checked={settings.negativeMarking.floorPerQuestionAtZero}
              onChange={(e) =>
                updateNegative('floorPerQuestionAtZero', e.target.checked)
              }
            />
            <span>{t('config.floorPerQuestion')}</span>
          </label>
          <label className="row">
            <input
              type="checkbox"
              checked={settings.negativeMarking.floorTotalAtZero}
              onChange={(e) => updateNegative('floorTotalAtZero', e.target.checked)}
            />
            <span>{t('config.floorTotal')}</span>
          </label>
        </div>
      </section>

      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button
          type="button"
          className="btn btn--primary btn--practice"
          onClick={() => onStart(settings)}
        >
          <span className="btn-content">
            <AppIcon name="play" size={15} />
            <span>{t('config.startSession')}</span>
          </span>
        </button>
      </div>
    </div>
  );
}
