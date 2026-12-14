import type { CardinalityMode, Question, UserAnswer } from '../../../domain/models/quiz';
import { useI18n } from '../../hooks/useI18n';
import { RichContent } from '../RichContent';
import { ChoiceRenderer } from './ChoiceRenderer';
import { ClozeRenderer } from './ClozeRenderer';
import { MatchingRenderer } from './MatchingRenderer';
import { MatrixRenderer } from './MatrixRenderer';
import { OrderingRenderer } from './OrderingRenderer';

interface QuestionRendererProps {
  question: Question;
  answer: UserAnswer | undefined;
  cardinalityMode: CardinalityMode;
  revealed: boolean;
  mediaUrls?: Record<string, string>;
  onChange: (answer: UserAnswer) => void;
}

export function QuestionRenderer({
  question,
  answer,
  cardinalityMode,
  revealed,
  mediaUrls,
  onChange,
}: QuestionRendererProps) {
  const { t } = useI18n();

  const getTypeBadge = (): string => {
    if (question.type === 'single' || question.type === 'multiple') {
      if (cardinalityMode === 'force-multiple') {
        return t('exam.types.multiple');
      }
      if (cardinalityMode === 'force-single') {
        return t('exam.types.single');
      }
      return question.type === 'single' ? t('exam.types.single') : t('exam.types.multiple');
    }
    if (question.type === 'matching') {
      return question.matchingMode === 'one-to-one'
        ? t('exam.types.matchingSingle')
        : t('exam.types.matchingMultiple');
    }
    if (question.type === 'ordering') return t('exam.types.ordering');
    if (question.type === 'matrix') {
      return question.matrixMode === 'single-per-row'
        ? t('exam.types.matrixSingle')
        : t('exam.types.matrixMultiple');
    }
    return t('exam.types.cloze');
  };

  return (
    <div className="stack-md">
      <div className="row-wrap">
        <span className="badge badge--accent">{getTypeBadge()}</span>
        <span className="badge">{t('common.pointsCount', { points: question.points })}</span>
      </div>

      {question.type !== 'cloze' && (
        <div style={{ fontSize: 'var(--text-lg)', fontWeight: 500 }}>
          <RichContent content={question.prompt} mediaUrls={mediaUrls} />
        </div>
      )}

      {(question.type === 'single' || question.type === 'multiple') && (
        <ChoiceRenderer
          question={question}
          answer={answer}
          cardinalityMode={cardinalityMode}
          revealed={revealed}
          mediaUrls={mediaUrls}
          onChange={onChange}
        />
      )}

      {question.type === 'matching' && (
        <MatchingRenderer
          question={question}
          answer={answer}
          revealed={revealed}
          mediaUrls={mediaUrls}
          onChange={onChange}
        />
      )}

      {question.type === 'ordering' && (
        <OrderingRenderer
          question={question}
          answer={answer}
          revealed={revealed}
          mediaUrls={mediaUrls}
          onChange={onChange}
        />
      )}

      {question.type === 'matrix' && (
        <MatrixRenderer
          question={question}
          answer={answer}
          revealed={revealed}
          mediaUrls={mediaUrls}
          onChange={onChange}
        />
      )}

      {question.type === 'cloze' && (
        <ClozeRenderer
          question={question}
          answer={answer}
          revealed={revealed}
          mediaUrls={mediaUrls}
          onChange={onChange}
        />
      )}

      {revealed && question.explanation && (
        <div
          className="card"
          style={{
            backgroundColor: 'var(--color-accent-soft)',
            borderColor: 'var(--color-accent)',
          }}
        >
          <div className="text-xs muted" style={{ fontWeight: 700, marginBottom: 'var(--space-1)' }}>
            {t('exam.explanationTitle')}
          </div>
          <RichContent content={question.explanation} mediaUrls={mediaUrls} />
        </div>
      )}
    </div>
  );
}
