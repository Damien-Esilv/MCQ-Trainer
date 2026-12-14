import { useState } from 'react';
import type { OrderingQuestion, UserAnswer } from '../../../domain/models/quiz';
import { useI18n } from '../../hooks/useI18n';
import { AppIcon } from '../AppIcon';
import { RichContent } from '../RichContent';

interface OrderingRendererProps {
  question: OrderingQuestion;
  answer: UserAnswer | undefined;
  revealed: boolean;
  mediaUrls?: Record<string, string>;
  onChange: (answer: UserAnswer) => void;
}

export function OrderingRenderer({
  question,
  answer,
  revealed,
  mediaUrls,
  onChange,
}: OrderingRendererProps) {
  const { t } = useI18n();
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const itemMap = new Map(question.items.map((item) => [item.id, item]));
  const currentIds =
    answer?.type === 'ordering' && answer.orderedIds.length === question.items.length
      ? answer.orderedIds
      : question.items.map((item) => item.id);

  const moveItem = (fromIndex: number, toIndex: number) => {
    if (revealed) return;
    if (toIndex < 0 || toIndex >= currentIds.length || fromIndex === toIndex) return;
    const next = [...currentIds];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    onChange({ type: 'ordering', orderedIds: next });
  };

  return (
    <div className="stack-sm">
      {currentIds.map((id, idx) => {
        const item = itemMap.get(id);
        if (!item) return null;
        const isCorrectPos = revealed && question.correctOrder[idx] === id;

        let cls = 'option-item';
        if (revealed) {
          cls += isCorrectPos ? ' option-item--correct' : ' option-item--wrong';
        }

        return (
          <div
            key={id}
            tabIndex={revealed ? -1 : 0}
            draggable={!revealed}
            onDragStart={() => setDragIndex(idx)}
            onDragOver={(e) => {
              e.preventDefault();
            }}
            onDrop={() => {
              if (dragIndex !== null) {
                moveItem(dragIndex, idx);
                setDragIndex(null);
              }
            }}
            onKeyDown={(e) => {
              if (revealed) return;
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                e.stopPropagation();
                moveItem(idx, idx - 1);
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                e.stopPropagation();
                moveItem(idx, idx + 1);
              }
            }}
            className={cls}
            style={{ alignItems: 'center', cursor: revealed ? 'default' : 'grab' }}
          >
            <span className="badge">{idx + 1}</span>
            <div style={{ flex: 1 }}>
              <RichContent content={item.text} mediaUrls={mediaUrls} inline />
            </div>
            {!revealed && (
              <div className="row" style={{ gap: 'var(--space-1)' }}>
                <button
                  type="button"
                  className="btn btn--secondary btn--icon"
                  disabled={idx === 0}
                  onClick={() => moveItem(idx, idx - 1)}
                  aria-label={t('exam.orderingMoveUp')}
                >
                  <AppIcon name="arrowUp" size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn--secondary btn--icon"
                  disabled={idx === currentIds.length - 1}
                  onClick={() => moveItem(idx, idx + 1)}
                  aria-label={t('exam.orderingMoveDown')}
                >
                  <AppIcon name="arrowDown" size={14} />
                </button>
              </div>
            )}
          </div>
        );
      })}

      {revealed && (
        <div className="alert-banner" style={{ marginTop: 'var(--space-2)' }}>
          <strong>{t('results.expectedAnswer')} :</strong>{' '}
          {question.correctOrder
            .map((id, i) => `${i + 1}. ${itemMap.get(id)?.text ?? id}`)
            .join(' → ')}
        </div>
      )}
    </div>
  );
}
