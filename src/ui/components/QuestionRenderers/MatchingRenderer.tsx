import type { MatchingQuestion, UserAnswer } from '../../../domain/models/quiz';
import { useI18n } from '../../hooks/useI18n';
import { AppIcon } from '../AppIcon';
import { RichContent } from '../RichContent';

interface MatchingRendererProps {
  question: MatchingQuestion;
  answer: UserAnswer | undefined;
  revealed: boolean;
  mediaUrls?: Record<string, string>;
  onChange: (answer: UserAnswer) => void;
}

export function MatchingRenderer({
  question,
  answer,
  revealed,
  mediaUrls,
  onChange,
}: MatchingRendererProps) {
  const { t } = useI18n();
  const currentMatches = answer?.type === 'matching' ? answer.matches : {};
  const rightMap = new Map(question.rightItems.map((r) => [r.id, r.text]));

  const updateLeftSingle = (leftId: string, rightId: string) => {
    if (revealed) return;
    onChange({
      type: 'matching',
      matches: {
        ...currentMatches,
        [leftId]: rightId ? [rightId] : [],
      },
    });
  };

  const addLeftTarget = (leftId: string, rightId: string) => {
    if (revealed || !rightId) return;
    const prev = currentMatches[leftId] ?? [];
    if (prev.includes(rightId)) return;
    onChange({
      type: 'matching',
      matches: {
        ...currentMatches,
        [leftId]: [...prev, rightId],
      },
    });
  };

  const removeLeftTarget = (leftId: string, rightId: string) => {
    if (revealed) return;
    const prev = currentMatches[leftId] ?? [];
    onChange({
      type: 'matching',
      matches: {
        ...currentMatches,
        [leftId]: prev.filter((id) => id !== rightId),
      },
    });
  };

  return (
    <div className="stack-sm">
      {question.leftItems.map((left) => {
        const selected = currentMatches[left.id] ?? [];
        const expected = question.correctMatches[left.id] ?? [];
        const isOneToOneMatch =
          question.matchingMode === 'one-to-one' &&
          selected.length === expected.length &&
          selected.every((id) => expected.includes(id));

        return (
          <div key={left.id} className="matching-row-card">
            <div className="matching-row-grid">
              <div className="matching-left-label">
                <RichContent content={left.text} mediaUrls={mediaUrls} inline />
              </div>

              {question.matchingMode === 'one-to-one' ? (
                <div className="matching-right-area">
                  <select
                    className={`select ${
                      revealed
                        ? isOneToOneMatch
                          ? 'select--correct'
                          : 'select--wrong'
                        : ''
                    }`}
                    disabled={revealed}
                    value={selected[0] ?? ''}
                    onChange={(e) => updateLeftSingle(left.id, e.target.value)}
                  >
                    <option value="">{t('exam.matchingSelectPlaceholder')}</option>
                    {question.rightItems.map((right) => (
                      <option key={right.id} value={right.id}>
                        {right.text}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="matching-right-area stack-xs">
                  {selected.length > 0 ? (
                    <div className="row-wrap">
                      {selected.map((rid) => {
                        const isRight = expected.includes(rid);
                        const badgeCls = revealed
                          ? isRight
                            ? 'badge badge--success'
                            : 'badge badge--error'
                          : 'badge badge--accent';
                        return (
                          <span key={rid} className={badgeCls}>
                            <span>{rightMap.get(rid) ?? rid}</span>
                            {!revealed && (
                              <button
                                type="button"
                                onClick={() => removeLeftTarget(left.id, rid)}
                                className="tag-remove-btn"
                                aria-label={t('common.delete')}
                              >
                                <AppIcon name="close" size={12} />
                              </button>
                            )}
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    revealed && (
                      <span className="muted text-xs">{t('results.noAnswerGiven')}</span>
                    )
                  )}
                  {!revealed && (
                    <select
                      className="select"
                      value=""
                      onChange={(e) => addLeftTarget(left.id, e.target.value)}
                    >
                      <option value="">{t('exam.matchingAddPlaceholder')}</option>
                      {question.rightItems
                        .filter((r) => !selected.includes(r.id))
                        .map((right) => (
                          <option key={right.id} value={right.id}>
                            {right.text}
                          </option>
                        ))}
                    </select>
                  )}
                </div>
              )}
            </div>

            {revealed && (
              <div className="matching-expected-row matching-row-grid text-xs">
                <span className="muted">{t('results.expectedAnswer')} :</span>
                <div className="matching-right-area row-wrap">
                  {expected.length === 0 ? (
                    <span className="muted">{t('common.none')}</span>
                  ) : (
                    expected.map((eid) => (
                      <span key={eid} className="badge badge--success">
                        {rightMap.get(eid) ?? eid}
                      </span>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
