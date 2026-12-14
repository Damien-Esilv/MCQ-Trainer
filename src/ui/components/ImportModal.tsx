import { useRef, useState, type DragEvent } from 'react';
import { flattenFolderTree } from '../../domain/folderTree';
import type { Folder, Quiz, ValidationIssue } from '../../domain/models/quiz';
import { generateAiPrompt, type PromptTargetFormat } from '../../domain/promptGenerator';
import { parseQuizFile, parseQuizText } from '../../parsers/parserFactory';
import { importParsedQuiz } from '../../storage/quizRepository';
import { useI18n } from '../hooks/useI18n';
import { AppIcon } from './AppIcon';
import { Modal } from './Modal';

interface ImportModalProps {
  open: boolean;
  folders: Folder[];
  defaultFolderId: string | null;
  onClose: () => void;
  onImported: (quiz: Quiz) => void;
}

export function ImportModal({
  open,
  folders,
  defaultFolderId,
  onClose,
  onImported,
}: ImportModalProps) {
  const { t, locale } = useI18n();
  const [tab, setTab] = useState<'file' | 'paste'>('file');
  const [targetFolderId, setTargetFolderId] = useState<string>(defaultFolderId ?? '');
  const [pasteText, setPasteText] = useState('');
  const [promptFormat, setPromptFormat] = useState<PromptTargetFormat>('markdown');
  const [promptCopied, setPromptCopied] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<ValidationIssue[]>([]);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const folderValue = targetFolderId || null;

  const handleCopyPrompt = async () => {
    const prompt = generateAiPrompt(promptFormat, locale);
    await navigator.clipboard?.writeText(prompt);
    setPromptCopied(true);
    window.setTimeout(() => setPromptCopied(false), 2400);
  };

  const handleFile = async (file: File) => {
    setBusy(true);
    setErrors([]);
    try {
      const result = await parseQuizFile(file);
      if (result.errors.length > 0 || !result.quiz) {
        setErrors(result.errors);
        return;
      }
      const saved = await importParsedQuiz(result.quiz, {
        folderId: folderValue,
        media: result.media,
      });
      setPasteText('');
      onImported(saved);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      void handleFile(file);
    }
  };

  const handlePasteSubmit = async () => {
    setBusy(true);
    setErrors([]);
    try {
      const result = parseQuizText(pasteText);
      if (result.errors.length > 0 || !result.quiz) {
        setErrors(result.errors);
        return;
      }
      const saved = await importParsedQuiz(result.quiz, { folderId: folderValue });
      setPasteText('');
      onImported(saved);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} title={t('import.title')} onClose={onClose} maxWidth="760px">
      <div className="stack-md">
        {/* Encart Copie Prompt Générateur IA */}
        <div
          className="card"
          style={{
            backgroundColor: 'var(--color-accent-soft)',
            borderColor: 'var(--color-accent)',
          }}
        >
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-3)' }}>
            <div className="stack-xs" style={{ flex: '1 1 260px' }}>
              <div className="row" style={{ gap: 'var(--space-2)' }}>
                <AppIcon name="sparkles" size={16} />
                <strong>{t('import.promptBoxTitle')}</strong>
              </div>
              <div className="row-wrap text-sm">
                <span className="muted">{t('import.promptFormatLabel')}</span>
                <div className="tabs">
                  <button
                    type="button"
                    className={`tab-btn ${promptFormat === 'markdown' ? 'tab-btn--active' : ''}`}
                    onClick={() => setPromptFormat('markdown')}
                  >
                    Markdown
                  </button>
                  <button
                    type="button"
                    className={`tab-btn ${promptFormat === 'json' ? 'tab-btn--active' : ''}`}
                    onClick={() => setPromptFormat('json')}
                  >
                    JSON
                  </button>
                </div>
              </div>
            </div>
            <button type="button" className="btn btn--primary" onClick={handleCopyPrompt}>
              <AppIcon name={promptCopied ? 'check' : 'copy'} size={15} />
              <span>
                {promptCopied ? t('import.promptCopied') : t('import.copyGeneratorPrompt')}
              </span>
            </button>
          </div>
        </div>

        {/* Dossier cible + onglets */}
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-3)' }}>
          <div className="tabs">
            <button
              type="button"
              className={`tab-btn ${tab === 'file' ? 'tab-btn--active' : ''}`}
              onClick={() => {
                setTab('file');
                setErrors([]);
              }}
            >
              {t('import.tabFile')}
            </button>
            <button
              type="button"
              className={`tab-btn ${tab === 'paste' ? 'tab-btn--active' : ''}`}
              onClick={() => {
                setTab('paste');
                setErrors([]);
              }}
            >
              {t('import.tabPaste')}
            </button>
          </div>

          <label className="row text-sm" style={{ gap: 'var(--space-2)' }}>
            <span className="muted">{t('import.targetFolder')} :</span>
            <select
              className="select"
              style={{ width: 'auto', minWidth: '170px' }}
              value={targetFolderId}
              onChange={(e) => setTargetFolderId(e.target.value)}
            >
              <option value="">{t('library.uncategorized')}</option>
              {flattenFolderTree(folders).map((n) => (
                <option key={n.folder.id} value={n.folder.id}>
                  {n.pathLabel}
                </option>
              ))}
            </select>
          </label>
        </div>

        {tab === 'file' ? (
          <div
            className={`dropzone ${dragging ? 'dropzone--active' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
          >
            <div className="stack-sm" style={{ alignItems: 'center' }}>
              <AppIcon name="upload" size={28} />
              <strong>{t('import.dropzoneTitle')}</strong>
              <p className="muted text-sm" style={{ margin: 0 }}>
                {t('import.dropzoneSubtitle')}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.md,.markdown,.zip"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFile(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                className="btn btn--secondary"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
              >
                {t('import.chooseFile')}
              </button>
            </div>
          </div>
        ) : (
          <div className="stack-sm">
            <label className="text-sm muted" htmlFor="paste-quiz-textarea">
              {t('import.pasteLabel')}
            </label>
            <textarea
              id="paste-quiz-textarea"
              className="textarea"
              rows={11}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={t('import.pastePlaceholder')}
            />
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn--primary"
                disabled={busy || pasteText.trim().length === 0}
                onClick={handlePasteSubmit}
              >
                {t('import.validateAndImport')}
              </button>
            </div>
          </div>
        )}

        {errors.length > 0 && (
          <div className="alert-banner alert-banner--error stack-xs" role="alert">
            <strong>{t('import.errorsTitle', { count: errors.length })}</strong>
            <ul style={{ margin: 0, paddingLeft: 'var(--space-5)' }}>
              {errors.map((err, i) => (
                <li key={i}>{err.message}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Modal>
  );
}
