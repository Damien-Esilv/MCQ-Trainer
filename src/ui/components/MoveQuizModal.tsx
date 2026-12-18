import { useEffect, useState } from 'react';
import type { Folder, Quiz } from '../../domain/models/quiz';
import { useI18n } from '../hooks/useI18n';
import { FolderPickerPopover } from './FolderPickerPopover';
import { Modal } from './Modal';

interface MoveQuizModalProps {
  quiz: Quiz | null;
  folders: Folder[];
  onClose: () => void;
  onConfirmMove: (quizId: string, targetFolderId: string | null) => Promise<void>;
}

export function MoveQuizModal({
  quiz,
  folders,
  onClose,
  onConfirmMove,
}: MoveQuizModalProps) {
  const { t } = useI18n();
  const [targetFolderId, setTargetFolderId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (quiz) {
      setTargetFolderId(quiz.folderId);
    }
  }, [quiz]);

  if (!quiz) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      await onConfirmMove(quiz.id, targetFolderId);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={Boolean(quiz)} title={t('library.moveQuizTitle')} onClose={onClose} maxWidth="460px">
      <div className="stack-md">
        <p className="muted text-sm" style={{ margin: 0 }}>
          {t('library.moveQuizPrompt', { title: quiz.title })}
        </p>

        <div className="row-between" style={{ gap: 'var(--space-3)' }}>
          <span className="text-sm" style={{ fontWeight: 600 }}>
            {t('import.targetFolder')}
          </span>
          <FolderPickerPopover
            folders={folders}
            value={targetFolderId}
            onChange={setTargetFolderId}
            align="right"
          />
        </div>

        <div className="row" style={{ justifyContent: 'flex-end', gap: 'var(--space-2)' }}>
          <button type="button" className="btn btn--secondary" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={saving}
            onClick={() => void handleSave()}
          >
            {t('common.save')}
          </button>
        </div>
      </div>
    </Modal>
  );
}
