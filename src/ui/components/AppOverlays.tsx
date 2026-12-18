import type { Folder, Quiz } from '../../domain/models/quiz';
import type { SessionDraft } from '../../storage/sessionDraftRepository';
import type { AppUpdaterState } from '../hooks/useAppUpdater';
import { useI18n } from '../hooks/useI18n';
import { AppIcon } from './AppIcon';
import { CommandPalette } from './CommandPalette';
import { ConfirmDialog } from './ConfirmDialog';
import { StartupModals } from './StartupModals';

export interface ConfirmDialogState {
  title: string;
  message: string;
  danger?: boolean;
  onConfirm: () => Promise<void>;
}

interface AppOverlaysProps {
  globalDraggingFile: boolean;
  paletteOpen: boolean;
  quizzes: Quiz[];
  folders: Folder[];
  confirmState: ConfirmDialogState | null;
  startupDraft: SessionDraft | null;
  ready: boolean;
  isExamScreen: boolean;
  updater: AppUpdaterState;
  onClosePalette: () => void;
  onStartQuiz: (quiz: Quiz) => void;
  onOpenQuizDetail: (quiz: Quiz) => void;
  onNavigate: (name: 'library' | 'stats' | 'settings' | 'trash') => void;
  onToggleTheme: () => void;
  onClearConfirm: () => void;
  onResumeDraft: (draft: SessionDraft) => void;
  onDiscardDraft: () => Promise<void>;
}

export function AppOverlays({
  globalDraggingFile,
  paletteOpen,
  quizzes,
  folders,
  confirmState,
  startupDraft,
  ready,
  isExamScreen,
  updater,
  onClosePalette,
  onStartQuiz,
  onOpenQuizDetail,
  onNavigate,
  onToggleTheme,
  onClearConfirm,
  onResumeDraft,
  onDiscardDraft,
}: AppOverlaysProps) {
  const { t } = useI18n();

  return (
    <>
      {globalDraggingFile && (
        <div className="global-drop-overlay" aria-live="polite">
          <div className="stack-sm" style={{ alignItems: 'center' }}>
            <AppIcon name="upload" size={32} />
            <strong>{t('library.globalDropHint')}</strong>
          </div>
        </div>
      )}

      <CommandPalette
        open={paletteOpen}
        quizzes={quizzes}
        folders={folders}
        onClose={onClosePalette}
        onStartQuiz={onStartQuiz}
        onOpenQuizDetail={onOpenQuizDetail}
        onNavigate={onNavigate}
        onToggleTheme={onToggleTheme}
      />

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        message={confirmState?.message ?? ''}
        danger={confirmState?.danger}
        onCancel={onClearConfirm}
        onConfirm={() => {
          const action = confirmState?.onConfirm;
          onClearConfirm();
          if (action) void action();
        }}
      />

      <StartupModals
        draft={ready && !isExamScreen ? startupDraft : null}
        onResumeDraft={onResumeDraft}
        onDiscardDraft={onDiscardDraft}
        updater={updater}
        allowUpdateModal={ready && !isExamScreen}
      />
    </>
  );
}
