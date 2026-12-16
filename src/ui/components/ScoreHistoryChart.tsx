import { useMemo, useState } from 'react';
import {
  aggregateAttemptsByPeriod,
  getDefaultChartGranularity,
  type ChartGranularity,
} from '../../domain/engine/chartAggregation';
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
  const [manualGranularity, setManualGranularity] = useState<ChartGranularity | null>(null);

  const granularity = manualGranularity ?? getDefaultChartGranularity(attempts.length);
  const aggregatedPoints = useMemo(
    () => aggregateAttemptsByPeriod(attempts, granularity),
    [attempts, granularity]
  );

  if (attempts.length === 0) {
    return <p className="muted text-sm">{t('results.historyEmpty')}</p>;
  }

  const width = fullWidth ? 960 : compact ? 680 : 620;
  const height = fullWidth ? 168 : compact ? 132 : 176;
  const padLeft = 52;
  const padRight = 24;
  const insetX = 36;
  const padTop = 30;
  const padBottom = 26;

  const gridLeft = padLeft;
  const gridRight = width - padRight;
  const pointsLeft = gridLeft + insetX;
  const pointsSpan = Math.max(1, gridRight - insetX - pointsLeft);
  const plotH = height - padTop - padBottom;

  const isDense = aggregatedPoints.length > 24;

  const points = aggregatedPoints.map((item, idx) => {
    const x =
      aggregatedPoints.length === 1
        ? gridLeft + (gridRight - gridLeft) / 2
        : pointsLeft + (idx / (aggregatedPoints.length - 1)) * pointsSpan;
    const clampedPct = Math.max(0, Math.min(100, item.percentage));
    const y = padTop + plotH - (clampedPct / 100) * plotH;
    return { x, y, idx, data: item };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');
  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] ?? null : null;
  const chartAnimKey = `${granularity}-${aggregatedPoints.map((a) => a.id).join('-')}`;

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

  const granularityOptions: Array<{ key: ChartGranularity; label: string }> = [
    { key: 'attempt', label: t('chart.byAttempt') },
    { key: 'day', label: t('chart.byDay') },
    { key: 'month', label: t('chart.byMonth') },
    { key: 'year', label: t('chart.byYear') },
  ];

  return (
    <div className="stack-xs">
      {attempts.length > 1 && (
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          <div className="chart-granularity-bar" role="tablist">
            {granularityOptions.map((opt) => (
              <button
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={granularity === opt.key}
                className={`chart-granularity-btn ${
                  granularity === opt.key ? 'chart-granularity-btn--active' : ''
                }`}
                onClick={() => {
                  setHoveredIdx(null);
                  setManualGranularity(opt.key);
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {isDense && (
            <span className="text-xs muted">
              {t('stats.chartHoverHint', { count: aggregatedPoints.length })}
            </span>
          )}
        </div>
      )}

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
                {hoveredPoint.data.title}
              </strong>
              <div>
                <span>
                  {hoveredPoint.data.label} ·{' '}
                  <strong>{hoveredPoint.data.percentage}%</strong>
                  {hoveredPoint.data.count === 1
                    ? ` (${hoveredPoint.data.rawScore}/${hoveredPoint.data.maxScore})`
                    : ` · ${t('chart.attemptsAggregate', { count: hoveredPoint.data.count })}`}
                </span>
              </div>
              <div className="muted">
                {new Date(hoveredPoint.data.createdAt).toLocaleDateString()} ·{' '}
                {hoveredPoint.data.durationSeconds}s ·{' '}
                {t('common.questionsCount', { count: hoveredPoint.data.questionCount })}
              </div>
            </div>
          </div>
        )}

        <svg
          key={chartAnimKey}
          viewBox={`0 0 ${width} ${height}`}
          className="score-chart-svg"
          style={{
            maxHeight: fullWidth ? '204px' : compact ? '146px' : '204px',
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
              isHovered || !isDense || p.idx === 0 || p.idx === points.length - 1;
            const baseRadius = isDense ? 3.2 : compact ? 4.2 : 5;
            const staggerMs =
              points.length <= 1
                ? 0
                : Math.min(480, Math.round((p.idx / (points.length - 1)) * 420));

            // Décalage vertical léger si deux points consécutifs sont proches horizontalement et verticalement
            const prev = p.idx > 0 ? points[p.idx - 1] : null;
            const crowdBelow =
              prev && Math.abs(p.x - prev.x) < 42 && Math.abs(p.y - prev.y) < 16 && p.idx % 2 === 1;
            const labelY = crowdBelow && p.y < padTop + plotH - 18 ? p.y + 18 : p.y - 10;

            return (
              <g
                key={p.data.id}
                className={`score-chart-dot-group score-chart-dot-enter ${
                  p.data.attempt && onSelectAttempt ? 'score-chart-dot-group--clickable' : ''
                }`}
                style={{ animationDelay: `${staggerMs}ms` }}
                tabIndex={0}
                role={p.data.attempt && onSelectAttempt ? 'button' : undefined}
                aria-label={`${p.data.title} (${p.data.label}): ${p.data.percentage}%`}
                onMouseEnter={() => setHoveredIdx(p.idx)}
                onFocus={() => setHoveredIdx(p.idx)}
                onBlur={() => setHoveredIdx((curr) => (curr === p.idx ? null : curr))}
                onClick={() => {
                  if (p.data.attempt && onSelectAttempt) onSelectAttempt(p.data.attempt);
                }}
                onKeyDown={(e) => {
                  if (p.data.attempt && onSelectAttempt && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onSelectAttempt(p.data.attempt);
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
                    y={labelY}
                    textAnchor="middle"
                    fontSize={compact && !fullWidth ? '10' : '11'}
                    fontWeight="600"
                    fill="var(--color-ink)"
                  >
                    {p.data.percentage}%
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {!compact && (
        <div className="score-chart-pills-scroll">
          {aggregatedPoints.map((pt, i) => (
            <button
              key={pt.id}
              type="button"
              className={`badge ${getScoreBadgeClass(pt.percentage)}`}
              style={{ cursor: pt.attempt && onSelectAttempt ? 'pointer' : 'default' }}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => {
                if (pt.attempt && onSelectAttempt) onSelectAttempt(pt.attempt);
              }}
            >
              {pt.label} · {pt.percentage}%
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
