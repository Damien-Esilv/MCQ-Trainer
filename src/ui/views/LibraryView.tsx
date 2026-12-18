import { useEffect, useMemo, useState } from 'react';
import { ASSETS } from '../../assets/assets.registry';
import { buildFolderWeakReviewQuiz } from '../../domain/engine/weakSpots';
import {
  flattenFolderTree,
  getDescendantFolderIds,
  getFolderPathLabel,
} from '../../domain/folderTree';
import type { Attempt, Folder, Question, Quiz } from '../../domain/models/quiz';
import { createFolder, deleteFolder, updateFolder } from '../../storage/folderRepository';
import {
  duplicateQuiz,
  exportQuizFile,
  moveQuizToFolder,
  renameQuiz,
  saveQuiz,
  toggleQuizFavorite,
} from '../../storage/quizRepository';
import { saveExportBlob } from '../../storage/tauriStore';
import { moveQuizToTrash } from '../../storage/trashRepository';
import { AppIcon } from '../components/AppIcon';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { FolderBreadcrumb } from '../components/FolderBreadcrumb';
import { FolderSidebar, type FolderFilter } from '../components/FolderSidebar';
import { ImportModal } from '../components/ImportModal';
import { LibraryFolderSection } from '../components/LibraryFolderSection';
import { LibraryModals, type FolderModalState } from '../components/LibraryModals';
import { LibraryToolbar, type QuizSortMode } from '../components/LibraryToolbar';
import { MixedQuizModal } from '../components/MixedQuizModal';
import { MoveQuizModal } from '../components/MoveQuizModal';
import { QuizCard } from '../components/QuizCard';
import { useI18n } from '../hooks/useI18n';

interface LibraryViewProps {
  quizzes: Quiz[];
  folders: Folder[];
  attempts: Attempt[];
  externalImportFile?: File | null;
  onClearExternalImportFile?: () => void;
  onRefresh: () => Promise<void>;
  onSelectQuiz: (quiz: Quiz) => void;
  onStartFolderReview: (reviewQuiz: Quiz) => void;
  onOpenDetail: (quiz: Quiz) => void;
  onReviewAttempt?: (quiz: Quiz, attempt: Attempt) => void;
}

function questionMatchesQuery(q: Question, query: string): boolean {
  if (q.prompt.toLowerCase().includes(query)) return true;
  if (q.explanation?.toLowerCase().includes(query)) return true;
  if (q.type === 'single' || q.type === 'multiple') {
    return q.options.some((o) => o.text.toLowerCase().includes(query));
  }
  return false;
}

export function LibraryView({
  quizzes,
  folders,
  attempts,
  externalImportFile,
  onClearExternalImportFile,
  onRefresh,
  onSelectQuiz,
  onStartFolderReview,
  onOpenDetail,
  onReviewAttempt,
}: LibraryViewProps) {
  const { t } = useI18n();
  const [selectedFolder, setSelectedFolder] = useState<FolderFilter>('all');
  const [search, setSearch] = useState('');
  const [searchInQuestions, setSearchInQuestions] = useState(false);
  const [sortMode, setSortMode] = useState<QuizSortMode>('recent');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [mixOpen, setMixOpen] = useState(false);
  const [movingQuiz, setMovingQuiz] = useState<Quiz | null>(null);
  const [folderModal, setFolderModal] = useState<FolderModalState | null>(null);
  const [renamingQuiz, setRenamingQuiz] = useState<Quiz | null>(null);
  const [quizNameInput, setQuizNameInput] = useState('');
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    danger?: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (externalImportFile) setImportOpen(true);
  }, [externalImportFile]);

  const folderNodes = useMemo(() => flattenFolderTree(folders), [folders]);

  const folderPathMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const node of folderNodes) map.set(node.folder.id, node.pathLabel);
    return map;
  }, [folderNodes]);

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    for (const quiz of quizzes) {
      for (const tag of quiz.tags ?? []) set.add(tag);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [quizzes]);

  const attemptsByQuiz = useMemo(() => {
    const map = new Map<string, Attempt[]>();
    for (const att of attempts) {
      const list = map.get(att.quizId) ?? [];
      list.push(att);
      map.set(att.quizId, list);
    }
    for (const list of map.values()) list.sort((a, b) => b.createdAt - a.createdAt);
    return map;
  }, [attempts]);

  const isSpecialFilter =
    selectedFolder === 'all' ||
    selectedFolder === 'favorites' ||
    selectedFolder === 'uncategorized';

  const selectedFolderBranchIds = useMemo(
    () => (isSpecialFilter ? null : getDescendantFolderIds(folders, selectedFolder)),
    [folders, selectedFolder, isSpecialFilter]
  );

  const childSubfolders = useMemo(
    () =>
      isSpecialFilter
        ? []
        : folders
            .filter((f) => f.parentId === selectedFolder)
            .sort((a, b) => a.name.localeCompare(b.name)),
    [folders, selectedFolder, isSpecialFilter]
  );

  const filteredQuizzes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = quizzes.filter((quiz) => {
      if (selectedFolder === 'favorites' && !quiz.isFavorite) return false;
      if (selectedFolder === 'uncategorized' && quiz.folderId !== null) return false;
      if (selectedFolderBranchIds) {
        if (q) {
          if (!quiz.folderId || !selectedFolderBranchIds.has(quiz.folderId)) return false;
        } else if (quiz.folderId !== selectedFolder) {
          return false;
        }
      }
      if (selectedTag && !(quiz.tags ?? []).includes(selectedTag)) return false;
      if (!q) return true;
      if (
        quiz.title.toLowerCase().includes(q) ||
        quiz.description.toLowerCase().includes(q) ||
        (quiz.tags ?? []).some((tag) => tag.toLowerCase().includes(q))
      ) {
        return true;
      }
      return searchInQuestions && quiz.questions.some((question) => questionMatchesQuery(question, q));
    });

    const sorted = [...list];
    if (sortMode === 'title') {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortMode === 'questionCount') {
      sorted.sort((a, b) => b.questions.length - a.questions.length);
    } else if (sortMode === 'lowestScore') {
      sorted.sort((a, b) => {
        const aScore = attemptsByQuiz.get(a.id)?.[0]?.percentage ?? 101;
        const bScore = attemptsByQuiz.get(b.id)?.[0]?.percentage ?? 101;
        return aScore - bScore;
      });
    } else if (sortMode === 'unpracticed') {
      sorted.sort((a, b) => {
        const aCount = attemptsByQuiz.get(a.id)?.length ?? 0;
        const bCount = attemptsByQuiz.get(b.id)?.length ?? 0;
        if (aCount === 0 && bCount > 0) return -1;
        if (bCount === 0 && aCount > 0) return 1;
        return b.updatedAt - a.updatedAt;
      });
    } else {
      sorted.sort((a, b) => b.updatedAt - a.updatedAt);
    }
    return sorted;
  }, [
    quizzes,
    selectedFolder,
    selectedFolderBranchIds,
    selectedTag,
    search,
    searchInQuestions,
    sortMode,
    attemptsByQuiz,
  ]);

  const selectedFolderAttempts = useMemo(() => {
    if (!selectedFolderBranchIds) return [];
    const quizIds = new Set(
      quizzes
        .filter((q) => q.folderId !== null && selectedFolderBranchIds.has(q.folderId))
        .map((q) => q.id)
    );
    return attempts.filter((a) => quizIds.has(a.quizId)).sort((a, b) => a.createdAt - b.createdAt);
  }, [selectedFolderBranchIds, quizzes, attempts]);

  const selectedFolderPath = useMemo(
    () => (isSpecialFilter ? null : getFolderPathLabel(folders, selectedFolder)),
    [folders, selectedFolder, isSpecialFilter]
  );

  const folderWeakReview = useMemo(() => {
    if (!selectedFolderBranchIds || !selectedFolderPath) return null;
    const branchQuizzes = quizzes.filter(
      (q) => q.folderId !== null && selectedFolderBranchIds.has(q.folderId)
    );
    return buildFolderWeakReviewQuiz(
      selectedFolder,
      t('library.folderWeakQuizTitle', { folder: selectedFolderPath }),
      t('library.folderWeakQuizDesc', { folder: selectedFolderPath }),
      branchQuizzes,
      attempts
    );
  }, [selectedFolder, selectedFolderBranchIds, selectedFolderPath, quizzes, attempts, t]);

  const handleMoveQuiz = async (quizId: string, targetFolderId: string | null) => {
    await moveQuizToFolder(quizId, targetFolderId);
    await onRefresh();
  };

  const handleSaveFolderModal = async () => {
    if (!folderModal || !folderModal.name.trim()) return;
    if (folderModal.mode === 'create') {
      await createFolder(folderModal.name, folderModal.parentId);
    } else if (folderModal.folder) {
      await updateFolder(folderModal.folder.id, {
        name: folderModal.name,
        parentId: folderModal.parentId,
      });
    }
    setFolderModal(null);
    await onRefresh();
  };

  const requestDeleteFolder = (folder: Folder) => {
    setConfirmState({
      title: t('common.delete'),
      message: t('library.deleteFolderConfirm', { name: folder.name }),
      danger: true,
      onConfirm: async () => {
        await deleteFolder(folder.id);
        if (selectedFolder === folder.id) setSelectedFolder('all');
        await onRefresh();
      },
    });
  };

  const requestDeleteQuiz = (quiz: Quiz) => {
    setConfirmState({
      title: t('common.delete'),
      message: t('library.deleteQuizConfirm', { title: quiz.title }),
      danger: true,
      onConfirm: async () => {
        await moveQuizToTrash(quiz.id);
        setStatusBanner({
          kind: 'success',
          text: t('library.movedToTrash', { title: quiz.title }),
        });
        await onRefresh();
      },
    });
  };

  const handleRenameQuiz = async () => {
    if (!renamingQuiz || !quizNameInput.trim()) return;
    await renameQuiz(renamingQuiz.id, quizNameInput);
    setRenamingQuiz(null);
    setQuizNameInput('');
    await onRefresh();
  };

  const handleExportQuiz = async (quiz: Quiz, format: 'json' | 'markdown' | 'zip') => {
    const { blob, filename } = await exportQuizFile(quiz, format);
    await saveExportBlob(blob, filename);
  };

  const excludedParents = useMemo(() => {
    if (!folderModal || folderModal.mode !== 'edit' || !folderModal.folder) return new Set<string>();
    return getDescendantFolderIds(folders, folderModal.folder.id);
  }, [folderModal, folders]);

  return (
    <div className="stack-lg animate-fade-in">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-3)' }}>
        <h1 style={{ margin: 0, fontSize: 'var(--text-2xl)', letterSpacing: '-0.02em' }}>
          {t('library.title')}
        </h1>
        <div className="row-wrap" style={{ gap: 'var(--space-2)' }}>
          {quizzes.length > 0 && (
            <button type="button" className="btn btn--secondary" onClick={() => setMixOpen(true)}>
              <AppIcon name="sparkles" size={15} />
              <span>{t('library.mixQuizzes')}</span>
            </button>
          )}
          <button type="button" className="btn btn--primary" onClick={() => setImportOpen(true)}>
            <AppIcon name="plus" size={16} />
            <span>{t('library.importQuiz')}</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          className={`alert-banner ${
            statusBanner.kind === 'success' ? 'alert-banner--success' : 'alert-banner--error'
          } row-between`}
        >
          <span>{statusBanner.text}</span>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setStatusBanner(null)}>
            <AppIcon name="close" size={14} />
          </button>
        </div>
      )}

      <div className="library-layout">
        <FolderSidebar
          folders={folders}
          quizzes={quizzes}
          selectedFolder={selectedFolder}
          onSelectFolder={setSelectedFolder}
          onCreateFolder={(parentId) => setFolderModal({ mode: 'create', name: '', parentId })}
          onEditFolder={(folder) =>
            setFolderModal({ mode: 'edit', folder, name: folder.name, parentId: folder.parentId ?? null })
          }
          onDeleteFolder={requestDeleteFolder}
          onDropQuiz={(qId, fId) => void handleMoveQuiz(qId, fId)}
        />

        <section className="stack-md" style={{ minWidth: 0 }}>
          <FolderBreadcrumb
            folders={folders}
            selectedFolder={selectedFolder}
            onSelectFolder={setSelectedFolder}
            onDropQuiz={(qId, fId) => void handleMoveQuiz(qId, fId)}
          />

          <LibraryToolbar
            search={search}
            onChangeSearch={setSearch}
            searchInQuestions={searchInQuestions}
            onToggleSearchInQuestions={() => setSearchInQuestions((v) => !v)}
            sortMode={sortMode}
            onChangeSortMode={setSortMode}
            availableTags={availableTags}
            selectedTag={selectedTag}
            onSelectTag={setSelectedTag}
          />

          <LibraryFolderSection
            folders={folders}
            quizzes={quizzes}
            childSubfolders={childSubfolders}
            selectedFolderPath={selectedFolderPath}
            selectedFolderAttempts={selectedFolderAttempts}
            folderWeakReview={folderWeakReview}
            onSelectFolder={setSelectedFolder}
            onStartFolderReview={onStartFolderReview}
            onReviewAttempt={onReviewAttempt}
            onDropQuiz={(qId, fId) => void handleMoveQuiz(qId, fId)}
          />

          {childSubfolders.length === 0 && filteredQuizzes.length === 0 ? (
            <div className="card empty-state-card">
              <img
                src={selectedFolder === 'all' ? ASSETS.illustrations.emptyLibrary : ASSETS.illustrations.emptyFolder}
                alt=""
                className="empty-state-img"
              />
              <h2 style={{ margin: '0 0 var(--space-2) 0', fontSize: 'var(--text-lg)' }}>
                {t('library.emptyTitle')}
              </h2>
              <p className="muted text-sm empty-state-desc">
                {selectedFolder === 'all' ? t('library.emptyDescription') : t('library.emptyFolderDescription')}
              </p>
              <button type="button" className="btn btn--primary" onClick={() => setImportOpen(true)}>
                <AppIcon name="plus" size={16} />
                <span>{t('library.importQuiz')}</span>
              </button>
            </div>
          ) : (
            filteredQuizzes.length > 0 && (
              <div className="stack-xs">
                {childSubfolders.length > 0 && (
                  <span className="section-eyebrow">{t('library.mcqsSection')}</span>
                )}
                <div className="quiz-grid">
                  {filteredQuizzes.map((quiz) => (
                    <QuizCard
                      key={quiz.id}
                      quiz={quiz}
                      folderPathLabel={quiz.folderId ? folderPathMap.get(quiz.folderId) ?? null : null}
                      attempts={attemptsByQuiz.get(quiz.id) ?? []}
                      onStart={onSelectQuiz}
                      onOpenDetail={onOpenDetail}
                      onSelectFolder={(fId) => setSelectedFolder(fId ?? 'uncategorized')}
                      onToggleFavorite={async (q) => {
                        await toggleQuizFavorite(q.id);
                        await onRefresh();
                      }}
                      onRename={(q) => {
                        setRenamingQuiz(q);
                        setQuizNameInput(q.title);
                      }}
                      onDuplicate={async (q) => {
                        await duplicateQuiz(q.id, '(copie)');
                        await onRefresh();
                      }}
                      onMoveRequest={setMovingQuiz}
                      onDelete={requestDeleteQuiz}
                      onExport={(q, fmt) => void handleExportQuiz(q, fmt)}
                    />
                  ))}
                </div>
              </div>
            )
          )}
        </section>
      </div>

      <ImportModal
        open={importOpen}
        folders={folders}
        defaultFolderId={!isSpecialFilter ? selectedFolder : null}
        initialFile={externalImportFile}
        onClose={() => {
          setImportOpen(false);
          onClearExternalImportFile?.();
        }}
        onImported={async (saved) => {
          setStatusBanner({
            kind: 'success',
            text: t('import.success', { title: saved.title, count: saved.questions.length }),
          });
          await onRefresh();
        }}
      />

      <MixedQuizModal
        open={mixOpen}
        quizzes={quizzes}
        folders={folders}
        initialFolderFilter={selectedFolder}
        onClose={() => setMixOpen(false)}
        onCreateMix={async (mixed, saveToLib) => {
          if (saveToLib) {
            await saveQuiz(mixed);
            await onRefresh();
          }
          onStartFolderReview(mixed);
        }}
      />

      <MoveQuizModal
        quiz={movingQuiz}
        folders={folders}
        onClose={() => setMovingQuiz(null)}
        onConfirmMove={handleMoveQuiz}
      />

      <LibraryModals
        folderModal={folderModal}
        onChangeFolderModal={setFolderModal}
        onSaveFolderModal={handleSaveFolderModal}
        folderNodes={folderNodes}
        excludedParents={excludedParents}
        renamingQuiz={renamingQuiz}
        quizNameInput={quizNameInput}
        onChangeQuizNameInput={setQuizNameInput}
        onCloseRenameQuiz={() => setRenamingQuiz(null)}
        onSaveRenameQuiz={handleRenameQuiz}
      />

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        message={confirmState?.message ?? ''}
        danger={confirmState?.danger}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          const action = confirmState?.onConfirm;
          setConfirmState(null);
          if (action) void action();
        }}
      />
    </div>
  );
}
