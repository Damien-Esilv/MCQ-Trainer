import { useEffect, type Dispatch, type SetStateAction } from 'react';
import {
  goToQuestion,
  setSessionAnswer,
  toggleSessionFlag,
  type SessionState,
} from '../../domain/engine/quizEngine';
import { isAnswerProvided } from '../../domain/engine/scoringEngine';
import type { Question, UserAnswer } from '../../domain/models/quiz';

interface UseExamShortcutsParams {
  state: SessionState;
  setState: Dispatch<SetStateAction<SessionState>>;
  currentQuestion: Question | undefined;
  isCurrentRevealed: boolean;
  isPaused: boolean;
  onValidateOrNext: () => void;
  onTogglePause: () => void;
  onToggleShortcutsHelp: () => void;
}

export function useExamShortcuts({
  state,
  setState,
  currentQuestion,
  isCurrentRevealed,
  isPaused,
  onValidateOrNext,
  onTogglePause,
  onToggleShortcutsHelp,
}: UseExamShortcutsParams): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPaused) return;
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') {
        return;
      }
      if (document.querySelector('.rich-select-popover')) return;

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

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setState((s) => {
          const totalQ = s.questions.length;
          for (let step = 1; step <= totalQ; step += 1) {
            const idx = (s.currentIndex + step) % totalQ;
            if (!isAnswerProvided(s.questions[idx], s.answers[s.questions[idx].id])) {
              return goToQuestion(s, idx);
            }
          }
          return s;
        });
        return;
      }

      if ((e.key === 'p' || e.key === 'P') && state.settings.timerMode !== 'none') {
        e.preventDefault();
        onTogglePause();
        return;
      }

      if (e.key === '?') {
        e.preventDefault();
        onToggleShortcutsHelp();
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
        onValidateOrNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentQuestion,
    isCurrentRevealed,
    isPaused,
    state,
    setState,
    onValidateOrNext,
    onTogglePause,
    onToggleShortcutsHelp,
  ]);
}
