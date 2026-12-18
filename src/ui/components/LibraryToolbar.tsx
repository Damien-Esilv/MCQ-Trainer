import { useI18n } from '../hooks/useI18n';
import { AppIcon } from './AppIcon';

export type QuizSortMode =
  | 'recent'
  | 'title'
  | 'lowestScore'
  | 'unpracticed'
  | 'questionCount';

interface LibraryToolbarProps {
  search: string;
  onChangeSearch: (value: string) => void;
  searchInQuestions: boolean;
  onToggleSearchInQuestions: () => void;
  sortMode: QuizSortMode;
  onChangeSortMode: (mode: QuizSortMode) => void;
  availableTags: string[];
  selectedTag: string | null;
  onSelectTag: (tag: string | null) => void;
}

export function LibraryToolbar({
  search,
  onChangeSearch,
  searchInQuestions,
  onToggleSearchInQuestions,
  sortMode,
  onChangeSortMode,
  availableTags,
  selectedTag,
  onSelectTag,
}: LibraryToolbarProps) {
  const { t } = useI18n();

  return (
    <div className="stack-xs">
      <div className="row-wrap" style={{ gap: 'var(--space-2)' }}>
        <div className="search-input-wrap" style={{ flex: '1 1 240px', minWidth: 0 }}>
          <span className="search-input-icon">
            <AppIcon name="search" size={16} />
          </span>
          <input
            type="search"
            className="input search-input"
            placeholder={
              searchInQuestions
                ? t('library.searchQuestionsPlaceholder')
                : t('common.search')
            }
            value={search}
            onChange={(e) => onChangeSearch(e.target.value)}
          />
        </div>

        <button
          type="button"
          className={`btn library-toolbar-control ${searchInQuestions ? 'btn--accent' : 'btn--secondary'}`}
          onClick={onToggleSearchInQuestions}
          title={t('library.searchInQuestionsHint')}
        >
          <AppIcon name="search" size={14} />
          <span>{t('library.searchInQuestions')}</span>
        </button>

        <select
          className="select text-sm library-toolbar-select"
          aria-label={t('library.sortLabel')}
          value={sortMode}
          onChange={(e) => onChangeSortMode(e.target.value as QuizSortMode)}
        >
          <option value="recent">{t('library.sortRecent')}</option>
          <option value="title">{t('library.sortTitle')}</option>
          <option value="lowestScore">{t('library.sortLowestScore')}</option>
          <option value="unpracticed">{t('library.sortUnpracticed')}</option>
          <option value="questionCount">{t('library.sortQuestionCount')}</option>
        </select>
      </div>

      {availableTags.length > 0 && (
        <div className="row-wrap" style={{ gap: '6px' }}>
          <button
            type="button"
            className={`btn btn--sm ${selectedTag === null ? 'btn--accent' : 'btn--secondary'}`}
            onClick={() => onSelectTag(null)}
          >
            {t('common.all')}
          </button>
          {availableTags.map((tag) => (
            <button
              key={tag}
              type="button"
              className={`btn btn--sm ${selectedTag === tag ? 'btn--accent' : 'btn--secondary'}`}
              onClick={() => onSelectTag(selectedTag === tag ? null : tag)}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
