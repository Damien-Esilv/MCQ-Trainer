import { useMemo, useState } from 'react';
import type { SessionState } from '../../domain/engine/quizEngine';
import { isAnswerProvided } from '../../domain/engine/scoringEngine';
import { useI18n } from '../hooks/useI18n';
import { SegmentedControl, type SegmentedOption } from './SegmentedControl';

export type PillFilter = 'all' | 'unanswered' | 'flagged';

interface ExamNavigatorBarProps {
  state: SessionState;
  onSelectIndex: (idx: number) => void;
}

export function ExamNavigatorBar({ state, onSelectIndex }: ExamNavigatorBarProps) {
  const { t } = useI18n();
  const [pillFilter, setPillFilter] = useState<PillFilter>('all');

  const unansweredCount = useMemo(
    () =>
      state.questions.filter((q) => !isAnswerProvided(q, state.answers[q.id])).length,
    [state.questions, state.answers]
  );

  const filterOptions: SegmentedOption<PillFilter>[] = useMemo(
    () => [
      { value: 'all', label: `${t('common.all')} (${state.questions.length})` },
      { value: 'unanswered', label: `${t('exam.filterUnanswered')} (${unansweredCount})` },
      { value: 'flagged', label: `${t('exam.filterFlagged')} (${state.flaggedIds.size})` },
    ],
    [t, state.questions.length, unansweredCount, state.flaggedIds.size]
  );

  const visibleIndices = useMemo(() => {
    const out: number[] = [];
    state.questions.forEach((q, idx) => {
      if (pillFilter === 'unanswered' && isAnswerProvided(q, state.answers[q.id])) return;
      if (pillFilter === 'flagged' && !state.flaggedIds.has(q.id)) return;
      out.push(idx);
    });
    return out;
  }, [state.questions, state.answers, state.flaggedIds, pillFilter]);

  return (
    <div className="stack-xs">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
        <SegmentedControl
          size="sm"
          options={filterOptions}
          value={pillFilter}
          onChange={setPillFilter}
          ariaLabel={t('exam.navigatorLabel')}
        />
      </div>

      <div className="pill-nav" aria-label={t('exam.navigatorLabel')}>
        {visibleIndices.map((idx) => {
          const q = state.questions[idx];
          const answered = isAnswerProvided(q, state.answers[q.id]);
          const flagged = state.flaggedIds.has(q.id);
          const isCurrent = idx === state.currentIndex;

          let cls = 'pill-step';
          if (isCurrent) cls += ' pill-step--current';
          else if (flagged) cls += ' pill-step--flagged';
          else if (answered) cls += ' pill-step--answered';

          return (
            <button
              key={q.id}
              type="button"
              className={cls}
              onClick={() => onSelectIndex(idx)}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
