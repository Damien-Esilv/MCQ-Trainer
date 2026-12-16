import { useEffect, useMemo, useState } from 'react';
import { buildMixedQuiz, type MixStrategy } from '../../domain/engine/quizMixer';
import { flattenFolderTree, getDescendantFolderIds } from '../../domain/folderTree';
import type { Folder, Quiz } from '../../domain/models/quiz';
import { generateId } from '../../storage/tauriStore';
import { useI18n } from '../hooks/useI18n';
import { AppIcon } from './AppIcon';
import type { FolderFilter } from './FolderSidebar';
import { Modal } from './Modal';

interface MixedQuizModalProps {
  open: boolean;
  quizzes: Quiz[];
  folders: Folder[];
  initialFolderFilter: FolderFilter;
  onClose: () => void;
  onCreateMix: (quiz: Quiz, saveToLibrary: boolean) => Promise<void>;
}

export function MixedQuizModal({
  open,
  quizzes,
  folders,
  initialFolderFilter,
  onClose,
  onCreateMix,
}: MixedQuizModalProps) {
  const { t } = useI18n();
  const [folderScope, setFolderScope] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [strategy, setStrategy] = useState<MixStrategy>('proportional');
  const [targetCount, setTargetCount] = useState<number>(20);
  const [customTitle, setCustomTitle] = useState<string>('');
  const [saveToLibrary, setSaveToLibrary] = useState<boolean>(false);
  const [targetFolderId, setTargetFolderId] = useState<string | null>(null);

  const folderNodes = useMemo(() => flattenFolderTree(folders), [folders]);

  const visibleQuizzes = useMemo(() => {
    if (folderScope === 'all') return quizzes;
    if (folderScope === 'favorites') return quizzes.filter((q) => q.isFavorite);
    if (folderScope === 'uncategorized') return quizzes.filter((q) => q.folderId === null);
    const branch = getDescendantFolderIds(folders, folderScope);
    return quizzes.filter((q) => q.folderId !== null && branch.has(q.folderId));
  }, [quizzes, folders, folderScope]);

  useEffect(() => {
    if (!open) return;
    const initScope = initialFolderFilter;
    setFolderScope(initScope);
    const initialList =
      initScope === 'all'
        ? quizzes
        : initScope === 'favorites'
        ? quizzes.filter((q) => q.isFavorite)
        : initScope === 'uncategorized'
        ? quizzes.filter((q) => q.folderId === null)
        : (() => {
            const branch = getDescendantFolderIds(folders, initScope);
            return quizzes.filter((q) => q.folderId !== null && branch.has(q.folderId));
          })();
    setSelectedIds(new Set(initialList.map((q) => q.id)));
    setSaveToLibrary(false);
    setCustomTitle('');
    setTargetFolderId(
      initScope !== 'all' && initScope !== 'favorites' && initScope !== 'uncategorized'
        ? initScope
        : null
    );
  }, [open, initialFolderFilter, quizzes, folders]);

  const selectedQuizzes = useMemo(
    () => quizzes.filter((q) => selectedIds.has(q.id)),
    [quizzes, selectedIds]
  );

  const totalAvailableQuestions = useMemo(
    () => selectedQuizzes.reduce((sum, q) => sum + q.questions.length, 0),
    [selectedQuizzes]
  );

  const toggleQuiz = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleLaunch = async () => {
    if (selectedQuizzes.length === 0) return;
    const fallbackTitle = t('mixer.defaultTitle', { count: selectedQuizzes.length });
    const mixed = buildMixedQuiz({
      id: saveToLibrary ? generateId('qcm') : undefined,
      title: customTitle.trim() || fallbackTitle,
      description: t('mixer.selectedSummary', {
        quizzes: selectedQuizzes.length,
        questions:
          strategy === 'all'
            ? totalAvailableQuestions
            : Math.min(Math.max(1, targetCount), totalAvailableQuestions),
      }),
      quizzes: selectedQuizzes,
      strategy,
      targetCount: strategy === 'all' ? null : Math.max(1, targetCount),
      folderId: saveToLibrary ? targetFolderId : null,
    });
    await onCreateMix(mixed, saveToLibrary);
    onClose();
  };

  return (
    <Modal open={open} title={t('mixer.title')} onClose={onClose} maxWidth="660px">
      <div className="stack-md">
        <p className="muted text-sm" style={{ margin: 0 }}>
          {t('mixer.subtitle')}
        </p>

        <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          <label className="row text-sm" style={{ gap: 'var(--space-2)' }}>
            <span>{t('mixer.folderFilterLabel')}</span>
            <select
              className="select"
              style={{ width: 'auto', minWidth: '180px' }}
              value={folderScope}
              onChange={(e) => setFolderScope(e.target.value)}
            >
              <option value="all">{t('library.allQuizzes')}</option>
              <option value="favorites">{t('library.favorites')}</option>
              <option value="uncategorized">{t('library.uncategorized')}</option>
              {folderNodes.map((n) => (
                <option key={n.folder.id} value={n.folder.id}>
                  {n.pathLabel}
                </option>
              ))}
            </select>
          </label>

          <div className="row" style={{ gap: 'var(--space-2)' }}>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() =>
                setSelectedIds((prev) => {
                  const next = new Set(prev);
                  for (const q of visibleQuizzes) next.add(q.id);
                  return next;
                })
              }
            >
              {t('mixer.selectAll')}
            </button>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() =>
                setSelectedIds((prev) => {
                  const next = new Set(prev);
                  for (const q of visibleQuizzes) next.delete(q.id);
                  return next;
                })
              }
            >
              {t('mixer.clearSelection')}
            </button>
          </div>
        </div>

        <div className="mixer-quiz-list">
          {visibleQuizzes.map((q) => {
            const checked = selectedIds.has(q.id);
            return (
              <label
                key={q.id}
                className={`mixer-quiz-item ${checked ? 'mixer-quiz-item--checked' : ''}`}
              >
                <div className="row" style={{ gap: 'var(--space-2)', minWidth: 0 }}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleQuiz(q.id)}
                  />
                  <span
                    className="text-sm"
                    style={{
                      fontWeight: 600,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {q.title}
                  </span>
                </div>
                <span className="badge">
                  {q.questions.length === 1
                    ? t('common.questionCountOne')
                    : t('common.questionsCount', { count: q.questions.length })}
                </span>
              </label>
            );
          })}
        </div>

        <div className="badge badge--accent" style={{ alignSelf: 'flex-start' }}>
          {t('mixer.selectedSummary', {
            quizzes: selectedQuizzes.length,
            questions: totalAvailableQuestions,
          })}
        </div>

        <div className="scoring-grid">
          <label className="field-box text-sm">
            <span>{t('mixer.strategyLabel')}</span>
            <select
              className="select"
              value={strategy}
              onChange={(e) => setStrategy(e.target.value as MixStrategy)}
            >
              <option value="all">{t('mixer.strategyAll')}</option>
              <option value="random">{t('mixer.strategyRandom')}</option>
              <option value="proportional">{t('mixer.strategyProportional')}</option>
            </select>
          </label>

          {strategy !== 'all' && (
            <label className="field-box text-sm">
              <span>{t('mixer.targetCountLabel')}</span>
              <input
                type="number"
                min={1}
                max={Math.max(1, totalAvailableQuestions)}
                className="input"
                value={targetCount}
                onChange={(e) => setTargetCount(Math.max(1, Number(e.target.value) || 1))}
              />
            </label>
          )}
        </div>

        <label className="field-box text-sm">
          <span>{t('mixer.titleLabel')}</span>
          <input
            type="text"
            className="input"
            placeholder={t('mixer.defaultTitle', { count: Math.max(1, selectedQuizzes.length) })}
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
          />
        </label>

        <div className="stack-xs">
          <label className="row text-sm" style={{ gap: 'var(--space-2)' }}>
            <input
              type="checkbox"
              checked={saveToLibrary}
              onChange={(e) => setSaveToLibrary(e.target.checked)}
            />
            <span>{t('mixer.saveToLibraryLabel')}</span>
          </label>

          {saveToLibrary && (
            <label className="field-box text-sm">
              <span>{t('mixer.targetFolderLabel')}</span>
              <select
                className="select"
                value={targetFolderId ?? ''}
                onChange={(e) => setTargetFolderId(e.target.value || null)}
              >
                <option value="">{t('library.uncategorized')}</option>
                {folderNodes.map((n) => (
                  <option key={n.folder.id} value={n.folder.id}>
                    {n.pathLabel}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="row" style={{ justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={selectedQuizzes.length === 0 || totalAvailableQuestions === 0}
            onClick={() => void handleLaunch()}
          >
            <AppIcon name="play" size={14} />
            <span>{t('mixer.launchButton')}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
