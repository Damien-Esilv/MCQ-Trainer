export type TimerAlertPhase = 'none' | 'warning';

export interface TimerAlertEvaluation {
  phase: TimerAlertPhase;
  warningThresholdSeconds: number;
  halfwayReached: boolean;
}

/**
 * Calcule l'état d'alerte visuelle adaptative d'un chronomètre :
 * - À 50 % du temps écoulé : signale la mi-temps (flash court côté UI).
 * - Dans la dernière phase (min(300s / 5 min, max(5s, 25 % du temps total))) : passe en alerte orange.
 */
export function evaluateTimerVisualAlert(
  remainingSeconds: number,
  totalSeconds: number,
  enabled: boolean
): TimerAlertEvaluation {
  if (!enabled || totalSeconds <= 0) {
    return { phase: 'none', warningThresholdSeconds: 0, halfwayReached: false };
  }

  const warningThresholdSeconds = Math.min(
    300,
    Math.max(5, Math.round(totalSeconds * 0.25))
  );

  const halfwayReached = remainingSeconds > 0 && remainingSeconds <= totalSeconds / 2;
  const phase: TimerAlertPhase =
    remainingSeconds > 0 && remainingSeconds <= warningThresholdSeconds ? 'warning' : 'none';

  return {
    phase,
    warningThresholdSeconds,
    halfwayReached,
  };
}
