import type { FolderTreeNode } from '../../domain/folderTree';
import type { Folder, Quiz } from '../../domain/models/quiz';
import { useI18n } from '../hooks/useI18n';
import { Modal } from './Modal';

export interface FolderModalState {
  mode: 'create' | 'edit';
  folder?: Folder;
  name: string;
  parentId: string | null;
}

interface LibraryModalsProps {
  folderModal: FolderModalState | null;
  onChangeFolderModal: (next: FolderModalState | null) => void;
  onSaveFolderModal: () => Promise<void>;
  folderNodes: FolderTreeNode[];
  excludedParents: Set<string>;
  renamingQuiz: Quiz | null;
  quizNameInput: string;
  onChangeQuizNameInput: (val: string) => void;
  onCloseRenameQuiz: () => void;
  onSaveRenameQuiz: () => Promise<void>;
}

export function LibraryModals({
  folderModal,
  onChangeFolderModal,
  onSaveFolderModal,
  folderNodes,
  excludedParents,
  renamingQuiz,
  quizNameInput,
  onChangeQuizNameInput,
  onCloseRenameQuiz,
  onSaveRenameQuiz,
}: LibraryModalsProps) {
  const { t } = useI18n();

  return (
    <>
      <Modal
        open={Boolean(folderModal)}
        title={
          folderModal?.mode === 'create'
            ? t('library.newFolder')
            : t('library.renameFolder')
        }
        onClose={() => onChangeFolderModal(null)}
        maxWidth="440px"
      >
        {folderModal && (
          <div className="stack-md">
            <label className="stack-xs text-sm">
              <span>{t('library.folderNamePlaceholder')}</span>
              <input
                type="text"
                className="input"
                autoFocus
                placeholder={t('library.folderNamePlaceholder')}
                value={folderModal.name}
                onChange={(e) =>
                  onChangeFolderModal({ ...folderModal, name: e.target.value })
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void onSaveFolderModal();
                }}
              />
            </label>

            <label className="stack-xs text-sm">
              <span>{t('library.parentFolder')}</span>
              <select
                className="select"
                value={folderModal.parentId ?? ''}
                onChange={(e) =>
                  onChangeFolderModal({
                    ...folderModal,
                    parentId: e.target.value || null,
                  })
                }
              >
                <option value="">{t('library.rootFolder')}</option>
                {folderNodes
                  .filter((n) => !excludedParents.has(n.folder.id))
                  .map((n) => (
                    <option key={n.folder.id} value={n.folder.id}>
                      {n.pathLabel}
                    </option>
                  ))}
              </select>
            </label>

            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => onChangeFolderModal(null)}
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => void onSaveFolderModal()}
              >
                {t('common.save')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(renamingQuiz)}
        title={t('common.rename')}
        onClose={onCloseRenameQuiz}
        maxWidth="440px"
      >
        <div className="stack-md">
          <input
            type="text"
            className="input"
            autoFocus
            value={quizNameInput}
            onChange={(e) => onChangeQuizNameInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void onSaveRenameQuiz();
            }}
          />
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={onCloseRenameQuiz}
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => void onSaveRenameQuiz()}
            >
              {t('common.save')}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}
