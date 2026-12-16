import type { ClozeQuestion, UserAnswer } from '../../../domain/models/quiz';
import { useI18n } from '../../hooks/useI18n';
import { RichContent } from '../RichContent';
import { RichSelect } from '../RichSelect';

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
          const status = revealed ? (isCorrect ? 'correct' : 'wrong') : 'default';

          return (
            <span key={idx} className="cloze-blank-slot">
              <RichSelect
                variant="inline"
                status={status}
                disabled={revealed}
                allowClear
                value={selected}
                placeholder={t('exam.clozeSelectPlaceholder')}
                options={blank.options.map((opt) => ({ value: opt, label: opt }))}
                mediaUrls={mediaUrls}
                ariaLabel={`#${blankId}`}
                onChange={(val) => handleSelect(blankId, val)}
              />
              {revealed && !isCorrect && (
                <span className="badge badge--success">
                  <RichContent content={blank.correctOption} mediaUrls={mediaUrls} inline />
                </span>
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
}
