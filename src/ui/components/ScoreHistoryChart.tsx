import { useState } from 'react';
import type { Attempt } from '../../domain/models/quiz';
import { useI18n } from '../hooks/useI18n';
import { getScoreBadgeClass } from '../utils/scoreBadge';

interface ScoreHistoryChartProps {
  attempts: Attempt[];
  compact?: boolean;
  fullWidth?: boolean;
  onSelectAttempt?: (attempt: Attempt) => void;
}

export function ScoreHistoryChart({
  attempts,
  compact = false,
  fullWidth = false,
  onSelectAttempt,
}: ScoreHistoryChartProps) {
  const { t } = useI18n();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (attempts.length === 0) {
    return <p className="muted text-sm">{t('results.historyEmpty')}</p>;
  }

  const width = fullWidth ? 960 : compact ? 680 : 620;
  const height = fullWidth ? 156 : compact ? 120 : 168;
  const padLeft = 52;
  const padRight = 24;
  const insetX = 36;
  const padTop = 30;
  const padBottom = 22;

  const gridLeft = padLeft;
  const gridRight = width - padRight;
  const pointsLeft = gridLeft + insetX;
  const pointsSpan = Math.max(1, gridRight - insetX - pointsLeft);
  const plotH = height - padTop - padBottom;

  const isDense = attempts.length > 12;

  const points = attempts.map((att, idx) => {
    const x =
      attempts.length === 1
        ? gridLeft + (gridRight - gridLeft) / 2
        : pointsLeft + (idx / (attempts.length - 1)) * pointsSpan;
    const clampedPct = Math.max(0, Math.min(100, att.percentage));
    const y = padTop + plotH - (clampedPct / 100) * plotH;
    return { x, y, idx, attempt: att };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');
  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] ?? null : null;
  const chartAnimKey = attempts.map((a) => a.id).join('-');

  // Positionner l'infobulle à l'opposé du point pour ne jamais masquer le point ni le texte %
  const tooltipStyle = hoveredPoint
    ? (() => {
        const leftPct = Math.min(82, Math.max(18, (hoveredPoint.x / width) * 100));
        const placeBelow = hoveredPoint.y <= height * 0.48;
        if (placeBelow) {
          const topPct = ((hoveredPoint.y + 18) / height) * 100;
          return { left: `${leftPct}%`, top: `${topPct}%` };
        }
        const bottomPct = ((height - (hoveredPoint.y - 24)) / height) * 100;
        return { left: `${leftPct}%`, bottom: `${bottomPct}%` };
      })()
    : undefined;

  return (
    <div className="stack-xs">
      <div className="score-chart-wrap" onMouseLeave={() => setHoveredIdx(null)}>
        {hoveredPoint && tooltipStyle && (
          <div className="score-chart-tooltip" style={tooltipStyle} role="status">
            <div className="stack-xs" style={{ gap: '2px' }}>
              <strong
                style={{
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {hoveredPoint.attempt.quizTitle}
              </strong>
              <div>
                <span>
                  #{hoveredPoint.idx + 1} ·{' '}
                  <strong>{Math.round(hoveredPoint.attempt.percentage)}%</strong> (
                  {hoveredPoint.attempt.rawScore}/{hoveredPoint.attempt.maxScore})
                </span>
              </div>
              <div className="muted">
                {new Date(hoveredPoint.attempt.createdAt).toLocaleDateString()} ·{' '}
                {hoveredPoint.attempt.durationSeconds}s ·{' '}
                {t('common.questionsCount', { count: hoveredPoint.attempt.questionIds.length })}
              </div>
            </div>
          </div>
        )}

        <svg
          key={chartAnimKey}
          viewBox={`0 0 ${width} ${height}`}
          className="score-chart-svg"
          style={{
            maxHeight: fullWidth ? '192px' : compact ? '138px' : '196px',
          }}
          role="img"
          aria-label={t('results.historyTitle')}
        >
          {[0, 50, 100].map((tick) => {
            const y = padTop + plotH - (tick / 100) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={gridLeft}
                  y1={y}
                  x2={gridRight}
                  y2={y}
                  stroke="var(--color-border)"
                  strokeWidth="1"
                  strokeDasharray={tick === 50 ? '4 4' : undefined}
                />
                <text
                  x={gridLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="var(--color-muted)"
                >
                  {tick}%
                </text>
              </g>
            );
          })}

          {points.length > 1 && (
            <polyline
              className="score-chart-line"
              pathLength={1}
              fill="none"
              stroke="var(--color-ink)"
              strokeWidth={isDense ? '2' : '2.5'}
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylinePoints}
            />
          )}

          {points.map((p) => {
            const isHovered = hoveredIdx === p.idx;
            const showLabel =
              isHovered ||
              (!isDense &&
                (points.length <= 8 || p.idx === 0 || p.idx === points.length - 1));
            const baseRadius = isDense ? 3.2 : compact ? 4.2 : 5;
            const staggerMs =
              points.length <= 1 ? 0 : Math.min(480, Math.round((p.idx / (points.length - 1)) * 420));

            return (
              <g
                key={p.attempt.id}
                className={`score-chart-dot-group score-chart-dot-enter ${
                  onSelectAttempt ? 'score-chart-dot-group--clickable' : ''
                }`}
                style={{ animationDelay: `${staggerMs}ms` }}
                tabIndex={0}
                role={onSelectAttempt ? 'button' : undefined}
                aria-label={`${p.attempt.quizTitle} #${p.idx + 1}: ${Math.round(p.attempt.percentage)}%`}
                onMouseEnter={() => setHoveredIdx(p.idx)}
                onFocus={() => setHoveredIdx(p.idx)}
                onBlur={() => setHoveredIdx((curr) => (curr === p.idx ? null : curr))}
                onClick={() => onSelectAttempt?.(p.attempt)}
                onKeyDown={(e) => {
                  if (onSelectAttempt && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onSelectAttempt(p.attempt);
                  }
                }}
              >
                <circle cx={p.x} cy={p.y} r={13} fill="transparent" />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isHovered ? baseRadius + 2 : baseRadius}
                  fill={isHovered ? 'var(--color-ink)' : 'var(--color-accent)'}
                  stroke={isHovered ? 'var(--color-accent)' : 'var(--color-ink)'}
                  strokeWidth="2"
                />
                {showLabel && (
                  <text
                    x={p.x}
                    y={p.y - 10}
                    textAnchor="middle"
                    fontSize={compact && !fullWidth ? '10' : '11'}
                    fontWeight="600"
                    fill="var(--color-ink)"
                  >
                    {Math.round(p.attempt.percentage)}%
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {!compact && (
        <div
          className="row-between text-xs muted"
          style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}
        >
          <div className="score-chart-pills-scroll">
            {attempts.map((a, i) => (
              <button
                key={a.id}
                type="button"
                className={`badge ${getScoreBadgeClass(a.percentage)}`}
                style={{ cursor: onSelectAttempt ? 'pointer' : 'default' }}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => onSelectAttempt?.(a)}
              >
                #{i + 1} · {Math.round(a.percentage)}%
              </button>
            ))}
          </div>
          {isDense && (
            <span>{t('stats.chartHoverHint', { count: attempts.length })}</span>
          )}
        </div>
      )}
    </div>
  );
}
