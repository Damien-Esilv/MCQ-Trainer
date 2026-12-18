import { useMemo, useState } from 'react';
import { getMissedQuestionIds, type SessionState } from '../../domain/engine/quizEngine';
import { computeScoreDelta } from '../../domain/engine/studyInsights';
import { formatErrorSheetMarkdown } from '../../domain/exportErrorSheet';
import { buildRemediationAiPrompt } from '../../domain/remediationPrompt';
import type { Attempt, Question, Quiz, UserAnswer } from '../../domain/models/quiz';
import { saveExportBlob } from '../../storage/tauriStore';
import { AppIcon } from '../components/AppIcon';
import { QuestionEditorModal } from '../components/QuestionEditorModal';
import { QuestionRenderer } from '../components/QuestionRenderers/QuestionRenderer';
import { ScoreHistoryChart } from '../components/ScoreHistoryChart';
import { SegmentedControl, type SegmentedOption } from '../components/SegmentedControl';
import { useI18n } from '../hooks/useI18n';
import { useMediaUrls } from '../hooks/useMediaUrls';

interface ResultsViewProps {
  quiz: Quiz;
  attempt: Attempt;
  sessionState: SessionState;
  historyAttempts: Attempt[];
  isReviewOnly?: boolean;
  backLabel?: string;
  onUpdateQuestion?: (updated: Question) => Promise<void>;
  onRetryMissed: (missedIds: string[]) => void;
  onRetryAll: () => void;
  onBackToLibrary: () => void;
}

function formatChoiceSummary(
  question: Extract<Question, { type: 'single' | 'multiple' }>,
  answer: UserAnswer | undefined,
  emptyLabel: string,
  noAnswerLabel: string
): { submitted: string; expected: string } {
  const optMap = new Map(question.options.map((o) => [o.id, o.text]));
  const expected =
    question.correctOptionIds.length === 0
      ? emptyLabel
      : question.correctOptionIds.map((id) => optMap.get(id) ?? id).join(', ');

  if (!answer || answer.type !== 'choice') {
    return { submitted: noAnswerLabel, expected };
  }
  if (answer.selectedOptionIds.length === 0) {
    return {
      submitted: answer.explicitEmpty ? emptyLabel : noAnswerLabel,
      expected,
    };
  }
  return {
    submitted: answer.selectedOptionIds.map((id) => optMap.get(id) ?? id).join(', '),
    expected,
  };
}

export function ResultsView({
  quiz,
  attempt,
  sessionState,
  historyAttempts,
  isReviewOnly = false,
  backLabel,
  onUpdateQuestion,
  onRetryMissed,
  onRetryAll,
  onBackToLibrary,
}: ResultsViewProps) {
  const { t } = useI18n();
  const mediaUrls = useMediaUrls(quiz);
  const [filterMode, setFilterMode] = useState<'all' | 'errors' | 'flagged'>('all');
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [remediationCopied, setRemediationCopied] = useState(false);

  const scoreDelta = useMemo(
    () => computeScoreDelta(attempt, historyAttempts),
    [attempt, historyAttempts]
  );
  const avgSecPerQ = useMemo(() => {
    const qCount = sessionState.questions.length;
    return qCount > 0 ? Math.round(attempt.durationSeconds / qCount) : null;
  }, [attempt.durationSeconds, sessionState.questions.length]);

  const missedIds = useMemo(() => getMissedQuestionIds(attempt), [attempt]);
  const flaggedSet = useMemo(
    () => new Set(attempt.flaggedQuestionIds ?? Array.from(sessionState.flaggedIds)),
    [attempt.flaggedQuestionIds, sessionState.flaggedIds]
  );
  const evalMap = useMemo(
    () => new Map(attempt.evaluations.map((e) => [e.questionId, e])),
    [attempt.evaluations]
  );

  const displayedQuestions = useMemo(() => {
    if (filterMode === 'errors') {
      return sessionState.questions.filter((q) => {
        const ev = evalMap.get(q.id);
        return ev && ev.outcome !== 'correct';
      });
    }
    if (filterMode === 'flagged') {
      return sessionState.questions.filter((q) => flaggedSet.has(q.id));
    }
    return sessionState.questions;
  }, [filterMode, sessionState.questions, evalMap, flaggedSet]);

  const handleExportErrorMarkdown = async () => {
    const md = formatErrorSheetMarkdown({
      quizTitle: quiz.title,
      createdAt: attempt.createdAt,
      questions: sessionState.questions,
      answers: sessionState.answers,
      evaluations: attempt.evaluations,
      labels: {
        headingPrefix: t('results.errorSheetHeading'),
        dateLabel: t('historyModal.date'),
        yourAnswer: t('results.submittedAnswer'),
        expectedAnswer: t('results.expectedAnswer'),
        notAnswered: t('results.noAnswerGiven'),
        emptySelection: t('results.emptySelection'),
        explanation: t('exam.explanationTitle'),
        scoreLabel: t('historyModal.score'),
      },
    });
    const slug =
      quiz.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/gi, '-')
        .replace(/^-|-$/g, '') || 'qcm';
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    await saveExportBlob(blob, `${slug}-errors.md`);
  };

  const handleCopyRemediationPrompt = async () => {
    const missedSet = new Set(missedIds);
    const missedQs = sessionState.questions.filter((q) => missedSet.has(q.id));
    if (missedQs.length === 0) return;
    const prompt = buildRemediationAiPrompt(quiz.title, missedQs);
    await navigator.clipboard?.writeText(prompt);
    setRemediationCopied(true);
    window.setTimeout(() => setRemediationCopied(false), 2400);
  };

  const filterOptions: SegmentedOption<'all' | 'errors' | 'flagged'>[] = useMemo(
    () => [
      { value: 'all', label: t('results.showAllQuestions', { count: sessionState.questions.length }) },
      { value: 'errors', label: `${t('results.filterErrorsOnly')} (${missedIds.length})` },
      { value: 'flagged', label: t('results.filterFlaggedOnly', { count: flaggedSet.size }) },
    ],
    [t, sessionState.questions.length, missedIds.length, flaggedSet.size]
  );

  const handlePrintErrorPdf = () => {
    setFilterMode('errors');
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.print();
      });
    });
  };

  return (
    <div className="stack-lg animate-fade-in" style={{ maxWidth: '860px', margin: '0 auto' }}>
      <div className="print-only-header">
        <h1 style={{ margin: 0 }}>{t('results.errorSheetHeading')} — {quiz.title}</h1>
        <p className="muted text-xs" style={{ margin: 0 }}>
          {new Date(attempt.createdAt).toLocaleString()} · {attempt.rawScore} / {attempt.maxScore} ({Math.round(attempt.percentage)}%)
        </p>
      </div>

      <div className="row-between no-print" style={{ flexWrap: 'wrap', gap: 'var(--space-3)' }}>
        <div className="stack-xs">
          <span className="section-eyebrow">
            {isReviewOnly ? t('results.reviewTitle') : t('results.title')}
          </span>
          <h1 style={{ margin: 0, fontSize: 'var(--text-2xl)' }}>{quiz.title}</h1>
        </div>
        <button type="button" className="btn btn--secondary" onClick={onBackToLibrary}>
          <AppIcon name="arrowLeft" size={15} />
          <span>{backLabel ?? t('results.backToLibrary')}</span>
        </button>
      </div>

      {/* Cartes métriques */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: 'var(--space-4)',
        }}
      >
        <div className="card stack-xs">
          <span className="text-xs muted">{t('results.scoreLabel')}</span>
          <strong style={{ fontSize: 'var(--text-2xl)' }}>
            {attempt.rawScore} / {attempt.maxScore}
          </strong>
        </div>

        <div className="card stack-xs">
          <span className="text-xs muted">{t('results.percentLabel')}</span>
          <div className="row" style={{ gap: 'var(--space-2)' }}>
            <strong style={{ fontSize: 'var(--text-2xl)' }}>
              {Math.round(attempt.percentage)}%
            </strong>
            {scoreDelta !== null && (
              <span
                className={`badge ${
                  scoreDelta > 0 ? 'badge--success' : scoreDelta < 0 ? 'badge--error' : ''
                }`}
              >
                {scoreDelta > 0 ? `+${scoreDelta}%` : `${scoreDelta}%`}
              </span>
            )}
          </div>
        </div>

        <div className="card stack-xs">
          <span className="text-xs muted">{t('results.timeSpent')}</span>
          <strong style={{ fontSize: 'var(--text-2xl)' }}>
            {Math.floor(attempt.durationSeconds / 60)}m {attempt.durationSeconds % 60}s
          </strong>
          {avgSecPerQ !== null && (
            <span className="text-xs muted">
              {t('results.avgPerQuestion', { seconds: avgSecPerQ })}
            </span>
          )}
        </div>

        <div className="card stack-xs">
          <div className="row-wrap">
            <span className="badge badge--success">
              {t('results.breakdown.correct')}: {attempt.counts.correct}
            </span>
            <span className="badge badge--warning">
              {t('results.breakdown.partial')}: {attempt.counts.partial}
            </span>
            <span className="badge badge--error">
              {t('results.breakdown.wrong')}: {attempt.counts.wrong}
            </span>
            <span className="badge">
              {t('results.breakdown.unanswered')}: {attempt.counts.unanswered}
            </span>
          </div>
        </div>
      </div>

      {/* Actions de relance & export fiche d'erreurs */}
      <div className="row-wrap no-print">
        {missedIds.length > 0 && (
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => onRetryMissed(missedIds)}
          >
            <AppIcon name="rotateCcw" size={15} />
            <span>{t('results.retryErrors', { count: missedIds.length })}</span>
          </button>
        )}
        <button type="button" className="btn btn--secondary" onClick={onRetryAll}>
          <AppIcon name="play" size={15} />
          <span>{t('results.retryAll')}</span>
        </button>
        {missedIds.length > 0 && (
          <>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => void handleExportErrorMarkdown()}
            >
              <AppIcon name="download" size={15} />
              <span>{t('results.exportErrorSheetMd')}</span>
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={handlePrintErrorPdf}
            >
              <AppIcon name="copy" size={15} />
              <span>{t('results.exportErrorSheetPdf')}</span>
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => void handleCopyRemediationPrompt()}
            >
              <AppIcon name={remediationCopied ? 'check' : 'sparkles'} size={15} />
              <span>
                {remediationCopied
                  ? t('results.remediationPromptCopied')
                  : t('results.copyRemediationPrompt')}
              </span>
            </button>
          </>
        )}
      </div>

      {/* Historique SVG */}
      <section className="card stack-sm no-print">
        <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>
          {t('results.historyTitle')}
        </h2>
        <ScoreHistoryChart attempts={historyAttempts} fullWidth />
      </section>

      {/* Filtre erreurs & drapeaux (SegmentedControl animé) */}
      <div className="row-between no-print" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
        <SegmentedControl
          options={filterOptions}
          value={filterMode}
          onChange={setFilterMode}
        />
      </div>

      {displayedQuestions.length === 0 ? (
        <div
          className={`alert-banner ${
            filterMode === 'errors' ? 'alert-banner--success' : ''
          }`}
        >
          {filterMode === 'flagged' ? t('results.noFlagged') : t('results.noErrors')}
        </div>
      ) : (
        <div className="stack-md">
          {displayedQuestions.map((question, idx) => {
            const ev = evalMap.get(question.id);
            const answer = sessionState.answers[question.id];
            const outcomeClass =
              ev?.outcome === 'correct'
                ? 'badge--success'
                : ev?.outcome === 'partial'
                ? 'badge--warning'
                : ev?.outcome === 'wrong'
                ? 'badge--error'
                : '';

            const choiceSummary =
              question.type === 'single' || question.type === 'multiple'
                ? formatChoiceSummary(
                    question,
                    answer,
                    t('results.emptySelection'),
                    t('results.noAnswerGiven')
                  )
                : null;

            return (
              <article key={question.id} className="card stack-md">
                <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                  <div className="row">
                    <span className="badge">#{idx + 1}</span>
                    {ev && (
                      <span className={`badge ${outcomeClass}`}>
                        {t(`results.breakdown.${ev.outcome}`)} · {ev.earnedPoints} /{' '}
                        {ev.maxPoints}
                      </span>
                    )}
                  </div>
                  {onUpdateQuestion && !quiz.id.startsWith('folder_review_') && !quiz.id.startsWith('mix_session_') && (
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm no-print"
                      onClick={() => setEditingQuestion(question)}
                    >
                      <AppIcon name="edit" size={13} />
                      <span>{t('editor.editButton')}</span>
                    </button>
                  )}
                </div>

                <QuestionRenderer
                  question={question}
                  answer={answer}
                  cardinalityMode={sessionState.settings.cardinalityMode}
                  revealed={true}
                  mediaUrls={mediaUrls}
                  onChange={() => {}}
                />

                {choiceSummary && (
                  <div className="row-wrap text-xs muted">
                    <span>
                      <strong>{t('results.submittedAnswer')} :</strong>{' '}
                      {choiceSummary.submitted}
                    </span>
                    <span>·</span>
                    <span>
                      <strong>{t('results.expectedAnswer')} :</strong>{' '}
                      {choiceSummary.expected}
                    </span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
      <QuestionEditorModal
        question={editingQuestion}
        mediaUrls={mediaUrls}
        onClose={() => setEditingQuestion(null)}
        onSave={async (updated) => {
          if (onUpdateQuestion) await onUpdateQuestion(updated);
        }}
      />
    </div>
  );
}
