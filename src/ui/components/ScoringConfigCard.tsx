import type { NegativeMarkingSettings, SessionSettings } from '../../domain/models/quiz';
import { useI18n } from '../hooks/useI18n';

interface ScoringConfigCardProps {
  negativeMarking: NegativeMarkingSettings;
  onChange: <K extends keyof NegativeMarkingSettings>(
    key: K,
    value: NegativeMarkingSettings[K]
  ) => void;
}

export function ScoringConfigCard({ negativeMarking, onChange }: ScoringConfigCardProps) {
  const { t } = useI18n();

  return (
    <section className="card stack-md">
      <h2 className="config-section-title">{t('config.scoringSection')}</h2>

      <div
        role="switch"
        tabIndex={0}
        aria-checked={negativeMarking.enabled}
        className="scoring-toggle-banner"
        onClick={() => onChange('enabled', !negativeMarking.enabled)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onChange('enabled', !negativeMarking.enabled);
          }
        }}
      >
        <div className="stack-xs" style={{ gap: '2px' }}>
          <strong className="text-sm">{t('config.enableNegativeMarking')}</strong>
          <span className="muted text-xs">{t('config.enableNegativeMarkingHint')}</span>
        </div>
        <span
          className={`switch-pill ${negativeMarking.enabled ? 'switch-pill--on' : ''}`}
          aria-hidden="true"
        >
          <span className="switch-pill-thumb" />
        </span>
      </div>

      <div className="scoring-grid">
        <label className="field-box text-sm">
          <span>{t('config.correctPoints')}</span>
          <input
            type="number"
            step="0.25"
            min="0.25"
            className="input"
            value={negativeMarking.correctPoints}
            onChange={(e) =>
              onChange('correctPoints', Math.max(0.25, Number(e.target.value) || 1))
            }
          />
        </label>

        <label
          className={`field-box text-sm ${
            !negativeMarking.enabled ? 'scoring-field--disabled' : ''
          }`}
        >
          <span>{t('config.wrongPenalty')}</span>
          <input
            type="number"
            step="0.25"
            min="0"
            disabled={!negativeMarking.enabled}
            className="input"
            value={negativeMarking.wrongPenalty}
            onChange={(e) =>
              onChange('wrongPenalty', Math.max(0, Number(e.target.value) || 0))
            }
          />
        </label>

        <label
          className={`field-box text-sm ${
            !negativeMarking.enabled ? 'scoring-field--disabled' : ''
          }`}
        >
          <span>{t('config.unansweredPenalty')}</span>
          <input
            type="number"
            step="0.25"
            min="0"
            disabled={!negativeMarking.enabled}
            className="input"
            value={negativeMarking.unansweredPenalty}
            onChange={(e) =>
              onChange('unansweredPenalty', Math.max(0, Number(e.target.value) || 0))
            }
          />
        </label>

        <label className="field-box text-sm">
          <span>{t('config.multiStrategy')}</span>
          <select
            className="select"
            value={negativeMarking.multiChoiceStrategy}
            onChange={(e) =>
              onChange(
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

      <div className="floor-toggle-grid">
        <label className="option-item floor-toggle-item">
          <input
            type="checkbox"
            checked={negativeMarking.floorPerQuestionAtZero}
            onChange={(e) => onChange('floorPerQuestionAtZero', e.target.checked)}
          />
          <span>{t('config.floorPerQuestion')}</span>
        </label>
        <label className="option-item floor-toggle-item">
          <input
            type="checkbox"
            checked={negativeMarking.floorTotalAtZero}
            onChange={(e) => onChange('floorTotalAtZero', e.target.checked)}
          />
          <span>{t('config.floorTotal')}</span>
        </label>
      </div>
    </section>
  );
}
