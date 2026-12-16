import { useMemo, useState } from 'react';
import { ASSETS } from '../../assets/assets.registry';
import { buildFolderWeakReviewQuiz } from '../../domain/engine/weakSpots';
import {
  flattenFolderTree,
  getDescendantFolderIds,
  getFolderPathLabel,
} from '../../domain/folderTree';
import type { Attempt, Folder, Quiz } from '../../domain/models/quiz';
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
import { FolderSidebar, type FolderFilter } from '../components/FolderSidebar';
import { ImportModal } from '../components/ImportModal';
import { LibraryModals, type FolderModalState } from '../components/LibraryModals';
import { MixedQuizModal } from '../components/MixedQuizModal';
import { QuizCard } from '../components/QuizCard';
import { ScoreHistoryChart } from '../components/ScoreHistoryChart';
import { useI18n } from '../hooks/useI18n';

interface LibraryViewProps {
  quizzes: Quiz[];
  folders: Folder[];
  attempts: Attempt[];
  onRefresh: () => Promise<void>;
  onSelectQuiz: (quiz: Quiz) => void;
  onStartFolderReview: (reviewQuiz: Quiz) => void;
  onOpenDetail: (quiz: Quiz) => void;
  onReviewAttempt?: (quiz: Quiz, attempt: Attempt) => void;
}

export function LibraryView({
  quizzes,
  folders,
  attempts,
  onRefresh,
  onSelectQuiz,
  onStartFolderReview,
  onOpenDetail,
  onReviewAttempt,
}: LibraryViewProps) {
  const { t } = useI18n();
  const [selectedFolder, setSelectedFolder] = useState<FolderFilter>('all');
  const [search, setSearch] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [mixOpen, setMixOpen] = useState(false);

  const [folderModal, setFolderModal] = useState<FolderModalState | null>(null);

  const [renamingQuiz, setRenamingQuiz] = useState<Quiz | null>(null);
  const [quizNameInput, setQuizNameInput] = useState('');
  const [statusBanner, setStatusBanner] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );

  const folderNodes = useMemo(() => flattenFolderTree(folders), [folders]);

  const attemptsByQuiz = useMemo(() => {
    const map = new Map<string, Attempt[]>();
    for (const att of attempts) {
      const list = map.get(att.quizId) ?? [];
      list.push(att);
      map.set(att.quizId, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => b.createdAt - a.createdAt);
    }
    return map;
  }, [attempts]);

  const selectedFolderBranchIds = useMemo(() => {
    if (
      selectedFolder === 'all' ||
      selectedFolder === 'favorites' ||
      selectedFolder === 'uncategorized'
    ) {
      return null;
    }
    return getDescendantFolderIds(folders, selectedFolder);
  }, [folders, selectedFolder]);

  const childSubfolders = useMemo(() => {
    if (
      selectedFolder === 'all' ||
      selectedFolder === 'favorites' ||
      selectedFolder === 'uncategorized'
    ) {
      return [];
    }
    return folders
      .filter((f) => f.parentId === selectedFolder)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [folders, selectedFolder]);

  const filteredQuizzes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quizzes.filter((quiz) => {
      if (selectedFolder === 'favorites' && !quiz.isFavorite) return false;
      if (selectedFolder === 'uncategorized' && quiz.folderId !== null) return false;
      if (selectedFolderBranchIds) {
        // Hors recherche, on affiche les QCM directs au même niveau que les sous-dossiers
        if (q) {
          if (!quiz.folderId || !selectedFolderBranchIds.has(quiz.folderId)) return false;
        } else if (quiz.folderId !== selectedFolder) {
          return false;
        }
      }
      if (!q) return true;
      return (
        quiz.title.toLowerCase().includes(q) ||
        quiz.description.toLowerCase().includes(q)
      );
    });
  }, [quizzes, selectedFolder, selectedFolderBranchIds, search]);

  const selectedFolderAttempts = useMemo(() => {
    if (!selectedFolderBranchIds) return [];
    const quizIds = new Set(
      quizzes
        .filter((q) => q.folderId !== null && selectedFolderBranchIds.has(q.folderId))
        .map((q) => q.id)
    );
    return attempts
      .filter((a) => quizIds.has(a.quizId))
      .sort((a, b) => a.createdAt - b.createdAt);
  }, [selectedFolderBranchIds, quizzes, attempts]);

  const selectedFolderPath = useMemo(() => {
    if (
      selectedFolder === 'all' ||
      selectedFolder === 'favorites' ||
      selectedFolder === 'uncategorized'
    ) {
      return null;
    }
    return getFolderPathLabel(folders, selectedFolder);
  }, [folders, selectedFolder]);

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

  const handleDeleteFolder = async (folder: Folder) => {
    if (!window.confirm(t('library.deleteFolderConfirm', { name: folder.name }))) return;
    await deleteFolder(folder.id);
    if (selectedFolder === folder.id) setSelectedFolder('all');
    await onRefresh();
  };

  const handleRenameQuiz = async () => {
    if (!renamingQuiz || !quizNameInput.trim()) return;
    await renameQuiz(renamingQuiz.id, quizNameInput);
    setRenamingQuiz(null);
    setQuizNameInput('');
    await onRefresh();
  };

  const handleDeleteQuiz = async (quiz: Quiz) => {
    if (!window.confirm(t('library.deleteQuizConfirm', { title: quiz.title }))) return;
    await moveQuizToTrash(quiz.id);
    setStatusBanner({
      kind: 'success',
      text: t('library.movedToTrash', { title: quiz.title }),
    });
    await onRefresh();
  };

  const handleDuplicateQuiz = async (quiz: Quiz) => {
    await duplicateQuiz(quiz.id, '(copie)');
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
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setMixOpen(true)}
            >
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
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setStatusBanner(null)}
          >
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
          onCreateFolder={(parentId) =>
            setFolderModal({ mode: 'create', name: '', parentId })
          }
          onEditFolder={(folder) =>
            setFolderModal({
              mode: 'edit',
              folder,
              name: folder.name,
              parentId: folder.parentId ?? null,
            })
          }
          onDeleteFolder={(folder) => void handleDeleteFolder(folder)}
        />

        <section className="stack-md" style={{ minWidth: 0 }}>
          <div className="search-input-wrap">
            <span className="search-input-icon">
              <AppIcon name="search" size={16} />
            </span>
            <input
              type="search"
              className="input search-input"
              placeholder={t('common.search')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {selectedFolderPath && (selectedFolderAttempts.length > 0 || folderWeakReview) && (
            <section className="card folder-progress-card stack-xs">
              <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
                <strong className="text-sm">
                  {t('library.folderProgress', { name: selectedFolderPath })}
                </strong>
                <div className="row" style={{ gap: 'var(--space-2)' }}>
                  {folderWeakReview && (
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => onStartFolderReview(folderWeakReview.reviewQuiz)}
                    >
                      <AppIcon name="rotateCcw" size={13} />
                      <span>
                        {t('library.practiceFolderWeak', {
                          count: folderWeakReview.missedCount,
                        })}
                      </span>
                    </button>
                  )}
                  <span className="badge">
                    {t('library.attemptsCount', { count: selectedFolderAttempts.length })}
                  </span>
                </div>
              </div>
              {selectedFolderAttempts.length > 0 && (
                <ScoreHistoryChart
                  attempts={selectedFolderAttempts}
                  compact
                  fullWidth
                  onSelectAttempt={
                    onReviewAttempt
                      ? (att) => {
                          const quiz = quizzes.find((q) => q.id === att.quizId);
                          if (quiz) onReviewAttempt(quiz, att);
                        }
                      : undefined
                  }
                />
              )}
            </section>
          )}

          {childSubfolders.length === 0 && filteredQuizzes.length === 0 ? (
            <div className="card empty-state-card">
              <img
                src={
                  selectedFolder === 'all'
                    ? ASSETS.illustrations.emptyLibrary
                    : ASSETS.illustrations.emptyFolder
                }
                alt=""
                className="empty-state-img"
              />
              <h2 style={{ margin: '0 0 var(--space-2) 0', fontSize: 'var(--text-lg)' }}>
                {t('library.emptyTitle')}
              </h2>
              <p className="muted text-sm empty-state-desc">
                {selectedFolder === 'all'
                  ? t('library.emptyDescription')
                  : t('library.emptyFolderDescription')}
              </p>
              <button type="button" className="btn btn--primary" onClick={() => setImportOpen(true)}>
                <AppIcon name="plus" size={16} />
                <span>{t('library.importQuiz')}</span>
              </button>
            </div>
          ) : (
            <div className="stack-md">
              {childSubfolders.length > 0 && (
                <div className="stack-xs">
                  <span className="section-eyebrow">{t('library.subfoldersSection')}</span>
                  <div className="subfolder-grid">
                    {childSubfolders.map((sub) => {
                      const subBranch = getDescendantFolderIds(folders, sub.id);
                      const subCount = quizzes.filter(
                        (q) => q.folderId !== null && subBranch.has(q.folderId)
                      ).length;
                      return (
                        <button
                          key={sub.id}
                          type="button"
                          className="card card--interactive folder-grid-card"
                          onClick={() => setSelectedFolder(sub.id)}
                        >
                          <div className="row" style={{ gap: 'var(--space-3)', minWidth: 0 }}>
                            <span className="folder-grid-icon">
                              <AppIcon name="folder" size={18} />
                            </span>
                            <div className="stack-xs" style={{ minWidth: 0, textAlign: 'left', gap: '2px' }}>
                              <strong
                                className="quiz-card-title"
                                style={{
                                  fontSize: 'var(--text-base)',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {sub.name}
                              </strong>
                              <span className="text-xs muted">
                                {subCount === 1
                                  ? t('common.mcqCountOne')
                                  : t('common.mcqsCount', { count: subCount })}
                              </span>
                            </div>
                          </div>
                          <AppIcon name="chevronRight" size={16} />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {filteredQuizzes.length > 0 && (
                <div className="stack-xs">
                  {childSubfolders.length > 0 && (
                    <span className="section-eyebrow">{t('library.mcqsSection')}</span>
                  )}
                  <div className="quiz-grid">
                    {filteredQuizzes.map((quiz) => (
                      <QuizCard
                        key={quiz.id}
                        quiz={quiz}
                        folders={folders}
                        attempts={attemptsByQuiz.get(quiz.id) ?? []}
                        onStart={onSelectQuiz}
                        onOpenDetail={onOpenDetail}
                        onToggleFavorite={async (q) => {
                          await toggleQuizFavorite(q.id);
                          await onRefresh();
                        }}
                        onRename={(q) => {
                          setRenamingQuiz(q);
                          setQuizNameInput(q.title);
                        }}
                        onDuplicate={(q) => void handleDuplicateQuiz(q)}
                        onDelete={(q) => void handleDeleteQuiz(q)}
                        onMoveFolder={async (qId, fId) => {
                          await moveQuizToFolder(qId, fId);
                          await onRefresh();
                        }}
                        onExport={(q, fmt) => void handleExportQuiz(q, fmt)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <ImportModal
        open={importOpen}
        folders={folders}
        defaultFolderId={
          selectedFolder !== 'all' &&
          selectedFolder !== 'favorites' &&
          selectedFolder !== 'uncategorized'
            ? selectedFolder
            : null
        }
        onClose={() => setImportOpen(false)}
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
    </div>
  );
}
