/**
 * Retourne la classe de badge de score à 4 niveaux :
 * - >= 75 % : vert émeraude soutenu (badge--success-strong)
 * - 50 % à 74 % : vert sauge doux (badge--score-mid)
 * - 25 % à 49 % : orange (badge--warning)
 * - < 25 % : rouge (badge--error)
 */
export function getScoreBadgeClass(percentage: number): string {
  if (percentage >= 75) return 'badge--success-strong';
  if (percentage >= 50) return 'badge--score-mid';
  if (percentage >= 25) return 'badge--warning';
  return 'badge--error';
}
