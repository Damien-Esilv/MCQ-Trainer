import type { Attempt } from '../../domain/models/quiz';
import { useI18n } from '../hooks/useI18n';

interface ScoreHistoryChartProps {
  attempts: Attempt[];
  compact?: boolean;
}

export function ScoreHistoryChart({ attempts, compact = false }: ScoreHistoryChartProps) {
  const { t } = useI18n();

  if (attempts.length === 0) {
    return <p className="muted text-sm">{t('results.historyEmpty')}</p>;
  }

  const width = compact ? 640 : 540;
  const height = compact ? 96 : 135;
  const padX = 36;
  const padY = compact ? 18 : 22;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const points = attempts.map((att, idx) => {
    const x =
      attempts.length === 1
        ? padX + plotW / 2
        : padX + (idx / (attempts.length - 1)) * plotW;
    const clampedPct = Math.max(0, Math.min(100, att.percentage));
    const y = padY + plotH - (clampedPct / 100) * plotH;
    return { x, y, attempt: att };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div className="stack-xs">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{
          width: '100%',
          height: 'auto',
          maxHeight: compact ? '96px' : '150px',
          display: 'block',
        }}
        role="img"
        aria-label={t('results.historyTitle')}
      >
        {[0, 50, 100].map((tick) => {
          const y = padY + plotH - (tick / 100) * plotH;
          return (
            <g key={tick}>
              <line
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="var(--color-border)"
                strokeWidth="1"
                strokeDasharray={tick === 50 ? '4 4' : undefined}
              />
              <text
                x={padX - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="var(--color-muted)"
              >
                {tick}%
              </text>
            </g>
          );
        })}

        {points.length > 1 && (
          <polyline
            fill="none"
            stroke="var(--color-ink)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polylinePoints}
          />
        )}

        {points.map((p) => (
          <g key={p.attempt.id}>
            <circle
              cx={p.x}
              cy={p.y}
              r={compact ? 4 : 5}
              fill="var(--color-accent)"
              stroke="var(--color-ink)"
              strokeWidth="2"
            />
            <text
              x={p.x}
              y={p.y - 8}
              textAnchor="middle"
              fontSize={compact ? '10' : '11'}
              fontWeight="600"
              fill="var(--color-ink)"
            >
              {Math.round(p.attempt.percentage)}%
            </text>
          </g>
        ))}
      </svg>

      {!compact && (
        <div className="row-wrap text-xs muted">
          {attempts.map((a, i) => (
            <span key={a.id} className="badge">
              #{i + 1} · {Math.round(a.percentage)}%
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
