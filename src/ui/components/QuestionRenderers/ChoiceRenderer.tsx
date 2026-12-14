import type {
  CardinalityMode,
  MultipleQuestion,
  SingleQuestion,
  UserAnswer,
} from '../../../domain/models/quiz';
import { useI18n } from '../../hooks/useI18n';
import { AppIcon } from '../AppIcon';
import { RichContent } from '../RichContent';

interface ChoiceRendererProps {
  question: SingleQuestion | MultipleQuestion;
  answer: UserAnswer | undefined;
  cardinalityMode: CardinalityMode;
  revealed: boolean;
  mediaUrls?: Record<string, string>;
  onChange: (answer: UserAnswer) => void;
}

export function ChoiceRenderer({
  question,
  answer,
  cardinalityMode,
  revealed,
  mediaUrls,
  onChange,
}: ChoiceRendererProps) {
  const { t } = useI18n();
  const selectedIds = answer?.type === 'choice' ? answer.selectedOptionIds : [];

  const renderAsSingle =
    cardinalityMode === 'force-single' ||
    (cardinalityMode === 'per-question' && question.type === 'single');

  const toggleOption = (optionId: string) => {
    if (revealed) return;
    if (renderAsSingle) {
      onChange({ type: 'choice', selectedOptionIds: [optionId] });
      return;
    }
    const exists = selectedIds.includes(optionId);
    const next = exists
      ? selectedIds.filter((id) => id !== optionId)
      : [...selectedIds, optionId];
    onChange({
      type: 'choice',
      selectedOptionIds: next,
      explicitEmpty: next.length === 0 ? true : undefined,
    });
  };

  const correctSet = new Set(question.correctOptionIds);

  return (
    <div className="stack-sm">
      {!renderAsSingle && question.type === 'multiple' && cardinalityMode === 'per-question' && (
        <p className="muted text-xs" style={{ margin: 0 }}>
          {t('exam.zeroAnswerHint')}
        </p>
      )}
      {question.options.map((opt, idx) => {
        const isSelected = selectedIds.includes(opt.id);
        const isCorrect = correctSet.has(opt.id);

        let itemClass = 'option-item';
        let statusLabel: string | null = null;
        let statusClass = '';

        if (revealed) {
          if (isCorrect && isSelected) {
            itemClass += ' option-item--correct';
            statusLabel = t('exam.status.correct');
            statusClass = 'badge--success';
          } else if (isCorrect && !isSelected) {
            itemClass += ' option-item--missed';
            statusLabel = t('exam.status.missed');
            statusClass = 'badge--success';
          } else if (!isCorrect && isSelected) {
            itemClass += ' option-item--wrong';
            statusLabel = t('exam.status.wrong');
            statusClass = 'badge--error';
          }
        } else if (isSelected) {
          itemClass += ' option-item--selected';
        }

        return (
          <button
            key={opt.id}
            type="button"
            disabled={revealed}
            className={itemClass}
            onClick={() => toggleOption(opt.id)}
            aria-pressed={isSelected}
          >
            <span
              className={`option-indicator ${
                renderAsSingle ? 'option-indicator--radio' : 'option-indicator--checkbox'
              } ${isSelected ? 'option-indicator--checked' : ''} ${
                revealed && isSelected && !isCorrect ? 'option-indicator--wrong' : ''
              } ${
                revealed && isCorrect && isSelected ? 'option-indicator--correct' : ''
              }`}
            >
              {isSelected && (
                <AppIcon
                  name={revealed && !isCorrect ? 'close' : 'check'}
                  size={12}
                />
              )}
            </span>
            <span className="option-text-wrap">
              <RichContent content={opt.text} mediaUrls={mediaUrls} inline />
            </span>
            {statusLabel && <span className={`badge ${statusClass}`}>{statusLabel}</span>}
            {!revealed && idx < 9 && <span className="option-key">{idx + 1}</span>}
          </button>
        );
      })}
    </div>
  );
}
