import { useCallback, useEffect, useRef, useState } from 'react';
import {
  countUnanswered,
  getEvaluationForQuestion,
  goToQuestion,
  revealCurrentQuestion,
  setSessionAnswer,
  submitSession,
  toggleSessionFlag,
  type SessionState,
} from '../../domain/engine/quizEngine';
import { isAnswerProvided } from '../../domain/engine/scoringEngine';
import type { Attempt, Quiz, UserAnswer } from '../../domain/models/quiz';
import { generateId } from '../../storage/db';
import { AppIcon } from '../components/AppIcon';
import { QuestionRenderer } from '../components/QuestionRenderers/QuestionRenderer';
import { useI18n } from '../hooks/useI18n';
import { useMediaUrls } from '../hooks/useMediaUrls';

interface ExamViewProps {
  quiz: Quiz;
  initialState: SessionState;
  onQuit: () => void;
  onFinish: (attempt: Attempt, finalState: SessionState) => void;
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function ExamView({ quiz, initialState, onQuit, onFinish }: ExamViewProps) {
  const { t } = useI18n();
  const mediaUrls = useMediaUrls(quiz);
  const [state, setState] = useState<SessionState>(initialState);
  const [timeExpiredBanner, setTimeExpiredBanner] = useState(false);

  const stateRef = useRef(state);
  stateRef.current = state;
  const primaryActionRef = useRef<HTMLButtonElement | null>(null);

  const [globalRemaining, setGlobalRemaining] = useState<number>(
    initialState.settings.timerMode === 'global'
      ? initialState.settings.globalTimerMinutes * 60
      : 0
  );
  const [questionRemaining, setQuestionRemaining] = useState<number>(
    initialState.settings.timerMode === 'per-question'
      ? initialState.settings.perQuestionTimerSeconds
      : 0
  );

  const currentQuestion = state.questions[state.currentIndex];
  const total = state.questions.length;
  const isTraining = state.settings.correctionMode === 'training';
  const isCurrentRevealed = currentQuestion ? state.revealedIds.has(currentQuestion.id) : false;

  const finalize = useCallback(
    (targetState: SessionState) => {
      if (targetState.finishedAttempt) return;
      const submitted = submitSession(targetState, generateId('att'));
      if (submitted.finishedAttempt) {
        onFinish(submitted.finishedAttempt, submitted);
      }
    },
    [onFinish]
  );

  const finalizeRef = useRef(finalize);
  finalizeRef.current = finalize;

  // Reset du timer par question uniquement lors du changement d'index
  useEffect(() => {
    if (state.settings.timerMode === 'per-question') {
      setQuestionRemaining(state.settings.perQuestionTimerSeconds);
    }
  }, [state.currentIndex, state.settings.timerMode, state.settings.perQuestionTimerSeconds]);

  // Tick timer stable (ne se réinitialise pas au clic sur une option)
  useEffect(() => {
    const timerMode = state.settings.timerMode;
    if (timerMode === 'none' || state.finishedAttempt) return;

    const timerId = window.setInterval(() => {
      const latest = stateRef.current;
      if (latest.finishedAttempt) return;

      if (timerMode === 'global') {
        setGlobalRemaining((prev) => {
          if (prev <= 0) return 0;
          if (prev === 1) {
            if (latest.settings.globalTimerAction === 'auto-submit') {
              queueMicrotask(() => finalizeRef.current(stateRef.current));
            } else {
              setTimeExpiredBanner(true);
            }
            return 0;
          }
          return prev - 1;
        });
      } else if (timerMode === 'per-question') {
        const curQ = latest.questions[latest.currentIndex];
        const revealed = curQ ? latest.revealedIds.has(curQ.id) : false;
        if (latest.settings.correctionMode === 'training' && revealed) {
          return;
        }
        setQuestionRemaining((prev) => {
          if (prev <= 1) {
            if (latest.currentIndex + 1 < latest.questions.length) {
              setState((s) => goToQuestion(s, s.currentIndex + 1));
              return latest.settings.perQuestionTimerSeconds;
            }
            queueMicrotask(() => finalizeRef.current(stateRef.current));
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => window.clearInterval(timerId);
  }, [state.settings.timerMode, Boolean(state.finishedAttempt)]);

  const handleValidateOrNext = useCallback(() => {
    if (!currentQuestion) return;
    if (isTraining && !isCurrentRevealed) {
      const prevTop = primaryActionRef.current?.getBoundingClientRect().top;
      setState((s) => revealCurrentQuestion(s));
      window.requestAnimationFrame(() => {
        const nextTop = primaryActionRef.current?.getBoundingClientRect().top;
        if (prevTop !== undefined && nextTop !== undefined && nextTop > prevTop) {
          window.scrollBy({ top: nextTop - prevTop, behavior: 'instant' });
        } else {
          window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
        }
      });
      return;
    }
    if (state.currentIndex + 1 < total) {
      setState((s) => goToQuestion(s, s.currentIndex + 1));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!isTraining) {
      const unanswered = countUnanswered(state);
      if (unanswered > 0 && !window.confirm(t('exam.submitConfirm', { unanswered }))) {
        return;
      }
    }
    finalize(state);
  }, [currentQuestion, isTraining, isCurrentRevealed, state, total, t, finalize]);

  // Raccourcis clavier globaux
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
        return;
      }

      if (e.key >= '1' && e.key <= '9' && currentQuestion && !isCurrentRevealed) {
        if (currentQuestion.type === 'single' || currentQuestion.type === 'multiple') {
          const opt = currentQuestion.options[Number(e.key) - 1];
          if (!opt) return;
          e.preventDefault();
          const renderAsSingle =
            state.settings.cardinalityMode === 'force-single' ||
            (state.settings.cardinalityMode === 'per-question' &&
              currentQuestion.type === 'single');
          const prev = state.answers[currentQuestion.id];
          const prevIds = prev?.type === 'choice' ? prev.selectedOptionIds : [];
          let nextAnswer: UserAnswer;
          if (renderAsSingle) {
            nextAnswer = { type: 'choice', selectedOptionIds: [opt.id] };
          } else {
            const nextIds = prevIds.includes(opt.id)
              ? prevIds.filter((id) => id !== opt.id)
              : [...prevIds, opt.id];
            nextAnswer = {
              type: 'choice',
              selectedOptionIds: nextIds,
              explicitEmpty: nextIds.length === 0 ? true : undefined,
            };
          }
          setState((s) => setSessionAnswer(s, currentQuestion.id, nextAnswer));
        }
        return;
      }

      if (e.key === 'f' || e.key === 'F') {
        if (currentQuestion) {
          e.preventDefault();
          setState((s) => toggleSessionFlag(s, currentQuestion.id));
        }
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setState((s) => goToQuestion(s, s.currentIndex - 1));
        return;
      }

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setState((s) => goToQuestion(s, s.currentIndex + 1));
        return;
      }

      if (e.key === 'Enter') {
        if (activeTag === 'BUTTON') return;
        e.preventDefault();
        handleValidateOrNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentQuestion, isCurrentRevealed, state, handleValidateOrNext]);

  if (!currentQuestion) return null;

  const progressPct = ((state.currentIndex + 1) / total) * 100;
  const isFlagged = state.flaggedIds.has(currentQuestion.id);
  const currentEval = isCurrentRevealed
    ? getEvaluationForQuestion(state, currentQuestion.id)
    : null;

  return (
    <div className="stack-md animate-fade-in">
      <div className="card exam-header-card stack-sm">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-3)' }}>
          <div className="row" style={{ minWidth: 0 }}>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => {
                if (window.confirm(t('exam.quitConfirm'))) onQuit();
              }}
            >
              {t('exam.quit')}
            </button>
            <strong className="text-sm exam-quiz-title">{quiz.title}</strong>
          </div>

          <div className="row-wrap">
            {state.settings.timerMode !== 'none' && (
              <span
                className={`badge ${
                  (state.settings.timerMode === 'global'
                    ? globalRemaining
                    : questionRemaining) <= 10
                    ? 'badge--error'
                    : 'badge--accent'
                }`}
              >
                <AppIcon name="clock" size={14} />
                <span>
                  {formatTime(
                    state.settings.timerMode === 'global'
                      ? globalRemaining
                      : questionRemaining
                  )}
                </span>
              </span>
            )}

            <span className="badge">
              {t('exam.questionProgress', {
                current: state.currentIndex + 1,
                total,
              })}
            </span>

            <button
              type="button"
              className={`btn btn--sm ${isFlagged ? 'btn--accent' : 'btn--secondary'}`}
              onClick={() => setState((s) => toggleSessionFlag(s, currentQuestion.id))}
            >
              <AppIcon name="flag" size={14} />
              <span>{isFlagged ? t('exam.flagged') : t('exam.flag')}</span>
            </button>
          </div>
        </div>

        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      <div className="pill-nav" aria-label={t('exam.navigatorLabel')}>
        {state.questions.map((q, idx) => {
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
              onClick={() => setState((s) => goToQuestion(s, idx))}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {timeExpiredBanner && (
        <div className="alert-banner alert-banner--warning" role="status">
          {t('exam.timeExpiredAlert')}
        </div>
      )}

      <div className="card stack-md">
        <QuestionRenderer
          question={currentQuestion}
          answer={state.answers[currentQuestion.id]}
          cardinalityMode={state.settings.cardinalityMode}
          revealed={isCurrentRevealed}
          mediaUrls={mediaUrls}
          onChange={(ans) =>
            setState((s) => setSessionAnswer(s, currentQuestion.id, ans))
          }
        />

        {isCurrentRevealed && currentEval && (
          <div
            className={`alert-banner ${
              currentEval.outcome === 'correct'
                ? 'alert-banner--success'
                : currentEval.outcome === 'partial'
                ? 'alert-banner--warning'
                : 'alert-banner--error'
            }`}
          >
            <strong>
              {t('exam.yourScore', {
                earned: currentEval.earnedPoints,
                max: currentEval.maxPoints,
              })}
            </strong>
          </div>
        )}
      </div>

      <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-3)' }}>
        <button
          type="button"
          className="btn btn--secondary"
          disabled={state.currentIndex === 0}
          onClick={() => setState((s) => goToQuestion(s, s.currentIndex - 1))}
        >
          <AppIcon name="arrowLeft" size={15} />
          <span>{t('common.previous')}</span>
        </button>

        <div className="row" style={{ gap: 'var(--space-2)' }}>
          {isTraining && !isCurrentRevealed ? (
            <button
              ref={primaryActionRef}
              type="button"
              className="btn btn--primary btn--practice"
              onClick={handleValidateOrNext}
            >
              <span className="btn-content">
                <AppIcon name="check" size={15} />
                <span>{t('exam.validate')}</span>
              </span>
            </button>
          ) : state.currentIndex + 1 < total ? (
            <button
              ref={primaryActionRef}
              type="button"
              className="btn btn--primary btn--practice"
              onClick={() => {
                setState((s) => goToQuestion(s, s.currentIndex + 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <span className="btn-content">
                <span>{t('exam.nextQuestion')}</span>
                <AppIcon name="arrowRight" size={15} />
              </span>
            </button>
          ) : (
            <button
              ref={primaryActionRef}
              type="button"
              className="btn btn--primary btn--practice"
              onClick={handleValidateOrNext}
            >
              <span className="btn-content">
                <AppIcon name="check" size={15} />
                <span>{t('exam.submitExam')}</span>
              </span>
            </button>
          )}

          {!isTraining && state.currentIndex + 1 < total && (
            <button
              type="button"
              className="btn btn--accent"
              onClick={() => {
                const unanswered = countUnanswered(state);
                if (
                  unanswered > 0 &&
                  !window.confirm(t('exam.submitConfirm', { unanswered }))
                ) {
                  return;
                }
                finalize(state);
              }}
            >
              {t('exam.submitExam')}
            </button>
          )}
        </div>
      </div>

      <div className="row text-xs muted" style={{ justifyContent: 'center' }}>
        <AppIcon name="keyboard" size={14} />
        <span>{t('exam.shortcutsHelp')}</span>
      </div>
    </div>
  );
}
