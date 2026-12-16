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
import {
  clearSessionDraft,
  saveSessionDraft,
  serializeSessionState,
} from '../../storage/sessionDraftRepository';
import { generateId } from '../../storage/tauriStore';
import { AppIcon } from '../components/AppIcon';
import { QuestionRenderer } from '../components/QuestionRenderers/QuestionRenderer';
import { useExamTimer } from '../hooks/useExamTimer';
import { useI18n } from '../hooks/useI18n';
import { useMediaUrls } from '../hooks/useMediaUrls';

interface ExamViewProps {
  quiz: Quiz;
  initialState: SessionState;
  initialRemainingSeconds?: number;
  blurOnPause: boolean;
  onQuit: () => void;
  onFinish: (attempt: Attempt, finalState: SessionState) => void;
}

function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function ExamView({
  quiz,
  initialState,
  initialRemainingSeconds,
  blurOnPause,
  onQuit,
  onFinish,
}: ExamViewProps) {
  const { t } = useI18n();
  const mediaUrls = useMediaUrls(quiz);
  const [state, setState] = useState<SessionState>(initialState);

  const primaryActionRef = useRef<HTMLButtonElement | null>(null);

  const currentQuestion = state.questions[state.currentIndex];
  const total = state.questions.length;
  const isTraining = state.settings.correctionMode === 'training';
  const isCurrentRevealed = currentQuestion ? state.revealedIds.has(currentQuestion.id) : false;

  const finalize = useCallback(
    (targetState: SessionState) => {
      if (targetState.finishedAttempt) return;
      const submitted = submitSession(targetState, generateId('att'));
      if (submitted.finishedAttempt) {
        void clearSessionDraft();
        onFinish(submitted.finishedAttempt, submitted);
      }
    },
    [onFinish]
  );

  const {
    remainingSeconds,
    isPaused,
    togglePause,
    timeExpiredBanner,
    alertPhase,
    halfwayFlash,
  } = useExamTimer({
    state,
    setState,
    initialRemainingSeconds,
    onFinalize: finalize,
  });

  const remainingRef = useRef(remainingSeconds);
  remainingRef.current = remainingSeconds;

  // Sauvegarde automatique du brouillon sur disque (sans perdre la session en fermant l'app)
  useEffect(() => {
    if (state.finishedAttempt) return;
    const timer = window.setTimeout(() => {
      void saveSessionDraft({
        quiz,
        session: serializeSessionState(state),
        remainingSeconds: remainingRef.current,
        savedAt: Date.now(),
      });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [quiz, state]);

  useEffect(() => {
    if (state.settings.timerMode === 'none' || state.finishedAttempt) return;
    const id = window.setInterval(() => {
      void saveSessionDraft({
        quiz,
        session: serializeSessionState(state),
        remainingSeconds: remainingRef.current,
        savedAt: Date.now(),
      });
    }, 5000);
    return () => window.clearInterval(id);
  }, [quiz, state]);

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
      if (isPaused) return;
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
        return;
      }
      if (document.querySelector('.rich-select-popover')) {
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
  }, [currentQuestion, isCurrentRevealed, isPaused, state, handleValidateOrNext]);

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
                if (window.confirm(t('exam.quitConfirm'))) {
                  void clearSessionDraft();
                  onQuit();
                }
              }}
            >
              {t('exam.quit')}
            </button>
            <strong className="text-sm exam-quiz-title">{quiz.title}</strong>
          </div>

          <div className="row-wrap">
            {state.settings.timerMode !== 'none' && (
              <>
                <span
                  className={`badge ${
                    remainingSeconds <= 10
                      ? 'badge--error'
                      : alertPhase === 'warning' || halfwayFlash
                      ? 'badge--warning'
                      : 'badge--accent'
                  }`}
                >
                  <AppIcon name="clock" size={14} />
                  <span className="exam-timer-digits">{formatTime(remainingSeconds)}</span>
                  {halfwayFlash && <span>· {t('exam.timerHalfwayNotice')}</span>}
                  {!halfwayFlash && alertPhase === 'warning' && (
                    <span>· {t('exam.timerWarningNotice')}</span>
                  )}
                </span>

                <button
                  type="button"
                  className={`btn btn--sm ${isPaused ? 'btn--accent' : 'btn--secondary'}`}
                  onClick={togglePause}
                >
                  <AppIcon name={isPaused ? 'play' : 'pause'} size={13} />
                  <span>{isPaused ? t('exam.resumeTimer') : t('exam.pauseTimer')}</span>
                </button>
              </>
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

      <div
        className={`card stack-md exam-question-card-wrap ${
          isPaused ? 'exam-question-card-wrap--paused' : ''
        }`}
      >
        <div className={`stack-md ${isPaused && blurOnPause ? 'exam-blurred-content' : ''}`}>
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

        {isPaused && (
          <div className="exam-pause-overlay" role="dialog" aria-modal="true">
            <div className="exam-pause-card stack-md">
              <strong style={{ fontSize: 'var(--text-lg)' }}>{t('exam.pausedTitle')}</strong>
              <p className="muted text-sm" style={{ margin: 0 }}>
                {blurOnPause ? t('exam.pausedBlurHint') : t('exam.pausedNoBlurHint')}
              </p>
              <button
                type="button"
                className="btn btn--primary btn--practice"
                onClick={togglePause}
              >
                <span className="btn-content">
                  <AppIcon name="play" size={15} />
                  <span>{t('exam.resumeTimer')}</span>
                </span>
              </button>
            </div>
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
