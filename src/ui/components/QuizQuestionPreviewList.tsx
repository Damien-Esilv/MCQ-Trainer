import { useMemo, useState } from 'react';
import type { QuestionWeakSpotStat } from '../../domain/engine/weakSpots';
import type { Question, Quiz } from '../../domain/models/quiz';
import { useI18n } from '../hooks/useI18n';
import { useMediaUrls } from '../hooks/useMediaUrls';
import { AppIcon } from './AppIcon';
import { QuestionEditorModal } from './QuestionEditorModal';
import { QuestionRenderer } from './QuestionRenderers/QuestionRenderer';
import { RichContent } from './RichContent';

interface QuizQuestionPreviewListProps {
  quiz: Quiz;
  weakStats: Map<string, QuestionWeakSpotStat>;
  onUpdateQuestion?: (updated: Question) => Promise<void>;
}

function getSearchableText(q: Question): string {
  const parts = [q.prompt, q.explanation ?? ''];
  if (q.type === 'single' || q.type === 'multiple') {
    for (const o of q.options) parts.push(o.text);
  }
  return parts.join(' ').toLowerCase();
}

function formatPreviewSnippet(prompt: string): string {
  const cleaned = prompt
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, (_, alt: string) =>
      alt ? `[${alt}]` : '[image]'
    )
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > 130 ? `${cleaned.slice(0, 130)}…` : cleaned;
}

export function QuizQuestionPreviewList({
  quiz,
  weakStats,
  onUpdateQuestion,
}: QuizQuestionPreviewListProps) {
  const { t } = useI18n();
  const mediaUrls = useMediaUrls(quiz);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAnswerMap, setShowAnswerMap] = useState<Record<string, boolean>>({});
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);

  const indexedQuestions = useMemo(
    () => quiz.questions.map((q, idx) => ({ question: q, index: idx + 1 })),
    [quiz.questions]
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return indexedQuestions;
    return indexedQuestions.filter(({ question }) =>
      getSearchableText(question).includes(query)
    );
  }, [indexedQuestions, search]);

  return (
    <section className="card stack-md">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
        <h2 className="config-section-title">
          {t('quizDetail.questionsPreviewTitle', { count: quiz.questions.length })}
        </h2>

        <div className="search-input-wrap" style={{ minWidth: '220px', flex: '0 1 280px' }}>
          <span className="search-input-icon">
            <AppIcon name="search" size={14} />
          </span>
          <input
            type="search"
            className="input search-input text-sm"
            placeholder={t('quizDetail.searchQuestionsPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="muted text-sm" style={{ margin: 0 }}>
          {t('quizDetail.noMatchingQuestions')}
        </p>
      ) : (
        <div className="stack-xs">
          {filtered.map(({ question, index }) => {
            const isOpen = expandedId === question.id;
            const revealAnswer = Boolean(showAnswerMap[question.id]);
            const stat = weakStats.get(question.id);
            const hasMisses = stat && stat.missedCount > 0;

            return (
              <div key={question.id} className="detail-question-card">
                <button
                  type="button"
                  className="detail-question-header"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setExpandedId((curr) => (curr === question.id ? null : question.id))
                  }
                >
                  <AppIcon name={isOpen ? 'chevronDown' : 'chevronRight'} size={14} />
                  <span className="badge">#{index}</span>
                  <span className="detail-question-prompt">
                    {formatPreviewSnippet(question.prompt)}
                  </span>
                  {hasMisses && (
                    <span className="badge badge--warning">
                      {t('quizDetail.missRateBadge', {
                        missed: stat.missedCount,
                        total: stat.attemptsCount,
                        rate: stat.missRate,
                      })}
                    </span>
                  )}
                  <span className="badge badge--accent">
                    {t('common.pointsCount', { points: question.points })}
                  </span>
                </button>

                {isOpen && (
                  <div className="detail-question-body stack-md">
                    <div className="row" style={{ justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
                      {onUpdateQuestion && (
                        <button
                          type="button"
                          className="btn btn--secondary btn--sm"
                          onClick={() => setEditingQuestion(question)}
                        >
                          <AppIcon name="edit" size={13} />
                          <span>{t('editor.editButton')}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        onClick={() =>
                          setShowAnswerMap((prev) => ({
                            ...prev,
                            [question.id]: !prev[question.id],
                          }))
                        }
                      >
                        <AppIcon name="eye" size={13} />
                        <span>
                          {revealAnswer
                            ? t('quizDetail.hideAnswer')
                            : t('quizDetail.showAnswer')}
                        </span>
                      </button>
                    </div>

                    {revealAnswer ? (
                      <QuestionRenderer
                        question={question}
                        answer={undefined}
                        cardinalityMode="per-question"
                        revealed={true}
                        mediaUrls={mediaUrls}
                        onChange={() => {}}
                      />
                    ) : (
                      <RichContent content={question.prompt} mediaUrls={mediaUrls} />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {onUpdateQuestion && (
        <QuestionEditorModal
          question={editingQuestion}
          mediaUrls={mediaUrls}
          onClose={() => setEditingQuestion(null)}
          onSave={onUpdateQuestion}
        />
      )}
    </section>
  );
}
