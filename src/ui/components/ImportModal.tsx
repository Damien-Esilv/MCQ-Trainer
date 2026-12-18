import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import type { Folder, Quiz, ValidationIssue } from '../../domain/models/quiz';
import { generateAiPrompt, type PromptTargetFormat } from '../../domain/promptGenerator';
import {
  parseQuizFile,
  parseQuizText,
  type UserSelectedFormat,
} from '../../parsers/parserFactory';
import { importParsedQuiz } from '../../storage/quizRepository';
import { useI18n } from '../hooks/useI18n';
import { AppIcon } from './AppIcon';
import { FolderPickerPopover } from './FolderPickerPopover';
import { Modal } from './Modal';
import { SegmentedControl, type SegmentedOption } from './SegmentedControl';

interface ImportModalProps {
  open: boolean;
  folders: Folder[];
  defaultFolderId: string | null;
  initialFile?: File | null;
  onClose: () => void;
  onImported: (quiz: Quiz) => void;
}

const ACCEPT_BY_FORMAT: Record<UserSelectedFormat, string> = {
  auto: '.json,.md,.markdown,.zip,.csv,.tsv,.xml,.gift,.txt',
  markdown: '.md,.markdown,.txt',
  json: '.json',
  zip: '.zip',
  csv: '.csv,.tsv,.txt',
  moodle: '.xml,.gift,.txt',
};

export function ImportModal({
  open,
  folders,
  defaultFolderId,
  initialFile,
  onClose,
  onImported,
}: ImportModalProps) {
  const { t, locale } = useI18n();
  const [tab, setTab] = useState<'file' | 'paste'>('file');
  const [targetFolderId, setTargetFolderId] = useState<string | null>(defaultFolderId);
  const [selectedFormat, setSelectedFormat] = useState<UserSelectedFormat>('auto');
  const [pasteText, setPasteText] = useState('');
  const [promptFormat, setPromptFormat] = useState<PromptTargetFormat>('markdown');
  const [promptCopied, setPromptCopied] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<ValidationIssue[]>([]);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (open) {
      setTargetFolderId(defaultFolderId);
      setErrors([]);
    }
  }, [open, defaultFolderId]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleFile = async (file: File) => {
    setBusy(true);
    setErrors([]);
    try {
      const result = await parseQuizFile(file, selectedFormat);
      if (result.errors.length > 0 || !result.quiz) {
        setErrors(result.errors);
        return;
      }
      const saved = await importParsedQuiz(result.quiz, {
        folderId: targetFolderId,
        media: result.media,
      });
      setPasteText('');
      onImported(saved);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (open && initialFile) {
      void handleFile(initialFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialFile]);

  const handleCopyPrompt = async () => {
    const prompt = generateAiPrompt(promptFormat, locale);
    await navigator.clipboard?.writeText(prompt);
    setPromptCopied(true);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setPromptCopied(false), 2600);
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
      const format = selectedFormat === 'zip' ? 'auto' : selectedFormat;
      const result = parseQuizText(pasteText, format);
      if (result.errors.length > 0 || !result.quiz) {
        setErrors(result.errors);
        return;
      }
      const saved = await importParsedQuiz(result.quiz, { folderId: targetFolderId });
      setPasteText('');
      onImported(saved);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const promptFormatOptions: SegmentedOption<PromptTargetFormat>[] = useMemo(
    () => [
      { value: 'markdown', label: 'Markdown' },
      { value: 'json', label: 'JSON' },
    ],
    []
  );

  const tabOptions: SegmentedOption<'file' | 'paste'>[] = useMemo(
    () => [
      { value: 'file', label: t('import.tabFileShort') },
      { value: 'paste', label: t('import.tabPaste') },
    ],
    [t]
  );

  const formatOptions: SegmentedOption<UserSelectedFormat>[] = useMemo(() => {
    const base: SegmentedOption<UserSelectedFormat>[] = [
      { value: 'auto', label: t('import.formatAuto') },
      { value: 'markdown', label: 'Markdown' },
      { value: 'json', label: 'JSON' },
      { value: 'csv', label: 'CSV' },
      { value: 'moodle', label: 'Moodle' },
    ];
    if (tab === 'file') {
      base.push({ value: 'zip', label: 'ZIP' });
    }
    return base;
  }, [t, tab]);

  const effectiveFormat: UserSelectedFormat =
    tab === 'paste' && selectedFormat === 'zip' ? 'auto' : selectedFormat;

  return (
    <Modal open={open} title={t('import.title')} onClose={onClose} maxWidth="780px">
      <div className="stack-md">
        {/* Encart Copie Prompt Générateur IA — largeur du bouton stabilisée */}
        <div className="card import-prompt-box stack-xs">
          <div className="import-prompt-row">
            <div className="stack-xs" style={{ minWidth: 0, flex: '1 1 auto' }}>
              <div className="row" style={{ gap: 'var(--space-2)' }}>
                <AppIcon name="sparkles" size={16} />
                <strong>{t('import.promptBoxTitle')}</strong>
              </div>
              <div className="row-wrap text-sm">
                <span className="muted">{t('import.promptFormatLabel')}</span>
                <SegmentedControl
                  size="sm"
                  options={promptFormatOptions}
                  value={promptFormat}
                  onChange={setPromptFormat}
                  ariaLabel={t('import.promptFormatLabel')}
                />
              </div>
            </div>

            <button
              type="button"
              className="btn btn--primary import-copy-btn"
              onClick={handleCopyPrompt}
            >
              <AppIcon name={promptCopied ? 'check' : 'copy'} size={15} />
              <span>
                {promptCopied ? t('import.promptCopiedShort') : t('import.copyGeneratorPrompt')}
              </span>
            </button>
          </div>
          <p
            className={`text-xs import-copy-feedback ${promptCopied ? 'import-copy-feedback--visible' : ''}`}
            role="status"
            aria-live="polite"
          >
            {promptCopied ? t('import.promptCopiedHint') : '\u00A0'}
          </p>
        </div>

        {/* Onglets File / Paste + Sélecteur de dossier hiérarchique */}
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-3)' }}>
          <SegmentedControl
            options={tabOptions}
            value={tab}
            onChange={(next) => {
              setTab(next);
              if (next === 'paste' && selectedFormat === 'zip') {
                setSelectedFormat('auto');
              }
              setErrors([]);
            }}
          />

          <div className="row text-sm" style={{ gap: 'var(--space-2)' }}>
            <span className="muted">{t('import.targetFolder')} :</span>
            <FolderPickerPopover
              folders={folders}
              value={targetFolderId}
              onChange={setTargetFolderId}
            />
          </div>
        </div>

        {/* Sélecteur explicite de format (Auto, Markdown, JSON, CSV, Moodle, ZIP) */}
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          <span className="text-xs muted" style={{ fontWeight: 600 }}>
            {t('import.formatSelectorLabel')}
          </span>
          <SegmentedControl
            size="sm"
            options={formatOptions}
            value={effectiveFormat}
            onChange={(next) => {
              setSelectedFormat(next);
              setErrors([]);
            }}
            ariaLabel={t('import.formatSelectorLabel')}
          />
        </div>

        {/* Panneau de dépôt / collage à gabarit strictement identique */}
        {tab === 'file' ? (
          <div
            className={`import-stage-panel import-stage-panel--drop ${dragging ? 'dropzone--active' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
          >
            <div className="stack-sm import-drop-inner">
              <AppIcon name="upload" size={28} />
              <strong>{t('import.dropzoneTitle')}</strong>
              <p className="muted text-sm" style={{ margin: 0 }}>
                {t('import.dropzoneSubtitleExtended')}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPT_BY_FORMAT[effectiveFormat]}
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
          <div className="import-stage-panel import-stage-panel--paste">
            <label className="text-xs muted" htmlFor="paste-quiz-textarea">
              {t('import.pasteLabelExtended')}
            </label>
            <textarea
              id="paste-quiz-textarea"
              className="textarea import-paste-textarea"
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={t('import.pastePlaceholderExtended')}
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
