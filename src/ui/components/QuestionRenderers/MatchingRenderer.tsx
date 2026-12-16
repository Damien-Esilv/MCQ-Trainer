import type { MatchingQuestion, UserAnswer } from '../../../domain/models/quiz';
import { useI18n } from '../../hooks/useI18n';
import { AppIcon } from '../AppIcon';
import { RichContent } from '../RichContent';
import { RichSelect } from '../RichSelect';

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
                  <RichSelect
                    variant="block"
                    status={revealed ? (isOneToOneMatch ? 'correct' : 'wrong') : 'default'}
                    disabled={revealed}
                    allowClear
                    value={selected[0] ?? ''}
                    placeholder={t('exam.matchingSelectPlaceholder')}
                    options={question.rightItems.map((right) => ({
                      value: right.id,
                      label: right.text,
                    }))}
                    mediaUrls={mediaUrls}
                    ariaLabel={left.text}
                    onChange={(val) => updateLeftSingle(left.id, val)}
                  />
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
                            <RichContent
                              content={rightMap.get(rid) ?? rid}
                              mediaUrls={mediaUrls}
                              inline
                            />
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
                    <RichSelect
                      variant="block"
                      value=""
                      placeholder={t('exam.matchingAddPlaceholder')}
                      options={question.rightItems
                        .filter((r) => !selected.includes(r.id))
                        .map((right) => ({
                          value: right.id,
                          label: right.text,
                        }))}
                      mediaUrls={mediaUrls}
                      ariaLabel={left.text}
                      onChange={(val) => addLeftTarget(left.id, val)}
                    />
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
                        <RichContent
                          content={rightMap.get(eid) ?? eid}
                          mediaUrls={mediaUrls}
                          inline
                        />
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
