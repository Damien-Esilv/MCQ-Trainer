import type { ClozeQuestion, UserAnswer } from '../../../domain/models/quiz';
import { useI18n } from '../../hooks/useI18n';
import { RichContent } from '../RichContent';

interface ClozeRendererProps {
  question: ClozeQuestion;
  answer: UserAnswer | undefined;
  revealed: boolean;
  mediaUrls?: Record<string, string>;
  onChange: (answer: UserAnswer) => void;
}

export function ClozeRenderer({
  question,
  answer,
  revealed,
  mediaUrls,
  onChange,
}: ClozeRendererProps) {
  const { t } = useI18n();
  const values = answer?.type === 'cloze' ? answer.values : {};

  const parts = question.prompt.split(/(\{\{\w+\}\})/g);

  const handleSelect = (blankId: string, value: string) => {
    if (revealed) return;
    onChange({
      type: 'cloze',
      values: {
        ...values,
        [blankId]: value,
      },
    });
  };

  return (
    <div className="stack-sm">
      <div style={{ lineHeight: 2 }}>
        {parts.map((part, idx) => {
          const match = part.match(/^\{\{(\w+)\}\}$/);
          if (!match) {
            return (
              <span key={idx}>
                <RichContent content={part} mediaUrls={mediaUrls} inline />
              </span>
            );
          }

          const blankId = match[1];
          const blank = question.blanks[blankId];
          if (!blank) return <span key={idx}>{part}</span>;

          const selected = values[blankId] ?? '';
          const isCorrect = selected === blank.correctOption;

          let selectCls = 'cloze-inline-select';
          if (revealed) {
            selectCls += isCorrect
              ? ' cloze-inline-select--correct'
              : ' cloze-inline-select--wrong';
          }

          return (
            <span key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <select
                className={selectCls}
                disabled={revealed}
                value={selected}
                onChange={(e) => handleSelect(blankId, e.target.value)}
                aria-label={`#${blankId}`}
              >
                <option value="">{t('exam.clozeSelectPlaceholder')}</option>
                {blank.options.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              {revealed && !isCorrect && (
                <span className="badge badge--success">{blank.correctOption}</span>
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
}
