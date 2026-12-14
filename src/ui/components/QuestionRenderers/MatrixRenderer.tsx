import type { MatrixQuestion, UserAnswer } from '../../../domain/models/quiz';
import { AppIcon } from '../AppIcon';
import { RichContent } from '../RichContent';

interface MatrixRendererProps {
  question: MatrixQuestion;
  answer: UserAnswer | undefined;
  revealed: boolean;
  mediaUrls?: Record<string, string>;
  onChange: (answer: UserAnswer) => void;
}

export function MatrixRenderer({
  question,
  answer,
  revealed,
  mediaUrls,
  onChange,
}: MatrixRendererProps) {
  const selections = answer?.type === 'matrix' ? answer.selections : {};
  const isSingle = question.matrixMode === 'single-per-row';

  const toggleCell = (rowId: string, colId: string) => {
    if (revealed) return;
    const prev = selections[rowId] ?? [];
    let nextRow: string[];
    if (isSingle) {
      nextRow = [colId];
    } else {
      nextRow = prev.includes(colId)
        ? prev.filter((id) => id !== colId)
        : [...prev, colId];
    }
    onChange({
      type: 'matrix',
      selections: {
        ...selections,
        [rowId]: nextRow,
      },
    });
  };

  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="matrix-table">
        <thead>
          <tr>
            <th />
            {question.columns.map((col) => (
              <th key={col.id}>{col.text}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {question.rows.map((row) => {
            const selectedCols = selections[row.id] ?? [];
            const expectedCols = question.correctMatrix[row.id] ?? [];

            return (
              <tr key={row.id}>
                <td>
                  <RichContent content={row.text} mediaUrls={mediaUrls} inline />
                </td>
                {question.columns.map((col) => {
                  const checked = selectedCols.includes(col.id);
                  const expected = expectedCols.includes(col.id);

                  let cellBg: string | undefined;
                  if (revealed) {
                    if (expected) cellBg = 'var(--color-success-bg)';
                    else if (checked && !expected) cellBg = 'var(--color-error-bg)';
                  }

                  return (
                    <td key={col.id} style={cellBg ? { backgroundColor: cellBg } : undefined}>
                      <button
                        type="button"
                        disabled={revealed}
                        onClick={() => toggleCell(row.id, col.id)}
                        className={`option-indicator ${
                          isSingle ? 'option-indicator--radio' : 'option-indicator--checkbox'
                        } ${checked ? 'option-indicator--checked' : ''}`}
                        aria-label={`${row.text} — ${col.text}`}
                        aria-pressed={checked}
                        style={{ margin: '0 auto' }}
                      >
                        {checked && <AppIcon name="check" size={12} />}
                      </button>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
