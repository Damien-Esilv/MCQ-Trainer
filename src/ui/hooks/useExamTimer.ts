import { useEffect, useRef, useState } from 'react';
import { goToQuestion, type SessionState } from '../../domain/engine/quizEngine';
import { evaluateTimerVisualAlert } from '../../domain/engine/timerAlerts';

interface UseExamTimerParams {
  state: SessionState;
  setState: React.Dispatch<React.SetStateAction<SessionState>>;
  initialRemainingSeconds?: number;
  onFinalize: (targetState: SessionState) => void;
}

export function useExamTimer({
  state,
  setState,
  initialRemainingSeconds,
  onFinalize,
}: UseExamTimerParams) {
  const [paused, setPaused] = useState(false);
  const [timeExpiredBanner, setTimeExpiredBanner] = useState(false);
  const [halfwayFlash, setHalfwayFlash] = useState(false);

  const [globalRemaining, setGlobalRemaining] = useState<number>(
    state.settings.timerMode === 'global'
      ? initialRemainingSeconds ?? state.settings.globalTimerMinutes * 60
      : 0
  );
  const [questionRemaining, setQuestionRemaining] = useState<number>(
    state.settings.timerMode === 'per-question'
      ? initialRemainingSeconds ?? state.settings.perQuestionTimerSeconds
      : 0
  );
  const skipInitialResetRef = useRef(
    typeof initialRemainingSeconds === 'number' && initialRemainingSeconds > 0
  );

  const stateRef = useRef(state);
  stateRef.current = state;
  const finalizeRef = useRef(onFinalize);
  finalizeRef.current = onFinalize;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const halfwayFiredRef = useRef(false);

  // Reset du timer par question au changement d'index
  useEffect(() => {
    if (state.settings.timerMode === 'per-question') {
      if (skipInitialResetRef.current) {
        skipInitialResetRef.current = false;
        return;
      }
      setQuestionRemaining(state.settings.perQuestionTimerSeconds);
      halfwayFiredRef.current = false;
      setHalfwayFlash(false);
    }
  }, [state.currentIndex, state.settings.timerMode, state.settings.perQuestionTimerSeconds]);

  // Tick d'horloge (suspendu pendant la pause)
  useEffect(() => {
    const timerMode = state.settings.timerMode;
    if (timerMode === 'none' || state.finishedAttempt) return;

    const timerId = window.setInterval(() => {
      if (pausedRef.current) return;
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
  }, [state.settings.timerMode, Boolean(state.finishedAttempt), setState]);

  const totalSeconds =
    state.settings.timerMode === 'global'
      ? state.settings.globalTimerMinutes * 60
      : state.settings.timerMode === 'per-question'
      ? state.settings.perQuestionTimerSeconds
      : 0;
  const remainingSeconds =
    state.settings.timerMode === 'global'
      ? globalRemaining
      : state.settings.timerMode === 'per-question'
      ? questionRemaining
      : 0;

  const alertEval = evaluateTimerVisualAlert(
    remainingSeconds,
    totalSeconds,
    Boolean(state.settings.timerVisualAlerts) && state.settings.timerMode !== 'none'
  );

  // Déclenchement unique du flash orange pâle de 0,5 s à la moitié du temps
  useEffect(() => {
    if (!alertEval.halfwayReached || halfwayFiredRef.current || paused) return;
    halfwayFiredRef.current = true;
    setHalfwayFlash(true);
    const t = window.setTimeout(() => setHalfwayFlash(false), 500);
    return () => window.clearTimeout(t);
  }, [alertEval.halfwayReached, paused]);

  // Synchronisation de l'attribut data-timer-alert sur .app-shell
  useEffect(() => {
    const shell = document.querySelector('.app-shell');
    if (!shell) return;
    if (paused || state.finishedAttempt || state.settings.timerMode === 'none') {
      shell.removeAttribute('data-timer-alert');
      return;
    }
    if (halfwayFlash) {
      shell.setAttribute('data-timer-alert', 'halfway');
    } else if (alertEval.phase === 'warning') {
      shell.setAttribute('data-timer-alert', 'warning');
    } else {
      shell.removeAttribute('data-timer-alert');
    }
    return () => {
      shell.removeAttribute('data-timer-alert');
    };
  }, [halfwayFlash, alertEval.phase, paused, state.finishedAttempt, state.settings.timerMode]);

  return {
    remainingSeconds,
    totalSeconds,
    isPaused: paused,
    togglePause: () => setPaused((p) => !p),
    timeExpiredBanner,
    alertPhase: alertEval.phase,
    halfwayFlash,
  };
}
