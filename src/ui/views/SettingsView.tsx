import { useRef, useState } from 'react';
import type { ThemePreference } from '../../domain/models/quiz';
import type { Locale } from '../../i18n';
import { exportGlobalBackupZip, importGlobalBackup } from '../../storage/backupService';
import { AppIcon } from '../components/AppIcon';
import { useI18n } from '../hooks/useI18n';

interface SettingsViewProps {
  themePreference: ThemePreference;
  blurOnPause: boolean;
  trashCount: number;
  onChangeTheme: (pref: ThemePreference) => Promise<void>;
  onChangeLocale: (locale: Locale) => Promise<void>;
  onChangeBlurOnPause: (blur: boolean) => Promise<void>;
  onOpenTrash: () => void;
  onRestored: () => Promise<void>;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function SettingsView({
  themePreference,
  blurOnPause,
  trashCount,
  onChangeTheme,
  onChangeLocale,
  onChangeBlurOnPause,
  onOpenTrash,
  onRestored,
}: SettingsViewProps) {
  const { t, locale } = useI18n();
  const [banner, setBanner] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null
  );
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const handleExport = async () => {
    const blob = await exportGlobalBackupZip();
    const date = new Date().toISOString().slice(0, 10);
    triggerDownload(blob, `qcm-trainer-backup-${date}.zip`);
  };

  const handleImport = async (file: File) => {
    try {
      const res = await importGlobalBackup(file);
      setBanner({ kind: 'success', text: t('library.backupSuccess', res) });
      await onRestored();
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      setBanner({ kind: 'error', text: t('library.backupError', { reason }) });
    }
  };

  return (
    <div className="stack-lg animate-fade-in" style={{ maxWidth: '760px', margin: '0 auto' }}>
      <h1 style={{ margin: 0, fontSize: 'var(--text-2xl)', letterSpacing: '-0.02em' }}>
        {t('settings.title')}
      </h1>

      {banner && (
        <div
          className={`alert-banner ${
            banner.kind === 'success' ? 'alert-banner--success' : 'alert-banner--error'
          } row-between`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setBanner(null)}
          >
            <AppIcon name="close" size={14} />
          </button>
        </div>
      )}

      <section className="card stack-md">
        <h2 className="config-section-title">{t('settings.appearanceTitle')}</h2>

        <div className="scoring-grid">
          <label className="field-box text-sm">
            <span>{t('settings.themeLabel')}</span>
            <select
              className="select"
              value={themePreference}
              onChange={(e) => void onChangeTheme(e.target.value as ThemePreference)}
            >
              <option value="auto">{t('app.themeAuto')}</option>
              <option value="light">{t('app.themeLight')}</option>
              <option value="dark">{t('app.themeDark')}</option>
            </select>
          </label>

          <label className="field-box text-sm">
            <span>{t('settings.languageLabel')}</span>
            <select
              className="select"
              value={locale}
              onChange={(e) => void onChangeLocale(e.target.value as Locale)}
            >
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>
        <p className="muted text-xs" style={{ margin: 0 }}>
          {t('settings.themeHint')}
        </p>

        <div
          role="switch"
          tabIndex={0}
          aria-checked={blurOnPause}
          className="scoring-toggle-banner"
          onClick={() => void onChangeBlurOnPause(!blurOnPause)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              void onChangeBlurOnPause(!blurOnPause);
            }
          }}
        >
          <div className="stack-xs" style={{ gap: '2px' }}>
            <strong className="text-sm">{t('settings.blurOnPauseLabel')}</strong>
            <span className="muted text-xs">{t('settings.blurOnPauseHint')}</span>
          </div>
          <span
            className={`switch-pill ${blurOnPause ? 'switch-pill--on' : ''}`}
            aria-hidden="true"
          >
            <span className="switch-pill-thumb" />
          </span>
        </div>
      </section>

      <section className="card stack-md">
        <h2 className="config-section-title">{t('settings.backupTitle')}</h2>
        <p className="muted text-sm" style={{ margin: 0 }}>
          {t('settings.backupHint')}
        </p>

        <div className="row-wrap">
          <button type="button" className="btn btn--primary" onClick={handleExport}>
            <AppIcon name="download" size={15} />
            <span>{t('library.exportAll')}</span>
          </button>

          <input
            ref={backupInputRef}
            type="file"
            accept=".zip,.json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImport(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => backupInputRef.current?.click()}
          >
            <AppIcon name="upload" size={15} />
            <span>{t('library.importBackup')}</span>
          </button>
        </div>
      </section>

      <div className="alert-banner text-sm row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-3)' }}>
        <div className="row" style={{ flex: 1, minWidth: '220px' }}>
          <AppIcon name="trash" size={16} />
          <span>{t('settings.trashRetentionInfo')}</span>
        </div>
        <button type="button" className="btn btn--secondary btn--sm" onClick={onOpenTrash}>
          <AppIcon name="trash" size={13} />
          <span>
            {t('settings.openTrash')}
            {trashCount > 0 ? ` (${trashCount})` : ''}
          </span>
        </button>
      </div>
    </div>
  );
}
