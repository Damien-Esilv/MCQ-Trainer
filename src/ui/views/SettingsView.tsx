import { useEffect, useRef, useState } from 'react';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import type { ThemePreference } from '../../domain/models/quiz';
import type { Locale } from '../../i18n';
import { exportGlobalBackupZip, importGlobalBackup } from '../../storage/backupService';
import {
  getCloudMirrorConfig,
  restoreFromCloudMirrorDir,
  saveCloudMirrorConfig,
  syncCloudMirrorToDir,
  type CloudMirrorConfig,
} from '../../storage/cloudMirrorService';
import { saveExportBlob } from '../../storage/tauriStore';
import { AppIcon } from '../components/AppIcon';
import type { AppUpdaterState } from '../hooks/useAppUpdater';
import { useI18n } from '../hooks/useI18n';

interface SettingsViewProps {
  themePreference: ThemePreference;
  blurOnPause: boolean;
  trashCount: number;
  updater: AppUpdaterState;
  onChangeTheme: (pref: ThemePreference) => Promise<void>;
  onChangeLocale: (locale: Locale) => Promise<void>;
  onChangeBlurOnPause: (blur: boolean) => Promise<void>;
  onOpenTrash: () => void;
  onRestored: () => Promise<void>;
}

export function SettingsView({
  themePreference,
  blurOnPause,
  trashCount,
  updater,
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
  const [mirror, setMirror] = useState<CloudMirrorConfig>({
    enabled: false,
    dir: null,
    lastSyncAt: null,
  });
  const [mirrorBusy, setMirrorBusy] = useState(false);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    getCloudMirrorConfig().then(setMirror).catch(() => {});
  }, []);

  const handleChooseMirrorDir = async () => {
    const selected = await openDialog({ directory: true, multiple: false });
    if (typeof selected !== 'string' || !selected) return;
    const next = await saveCloudMirrorConfig({ dir: selected });
    setMirror(next);
  };

  const handleToggleMirror = async () => {
    const nextEnabled = !mirror.enabled;
    const next = await saveCloudMirrorConfig({ enabled: nextEnabled });
    setMirror(next);
    if (nextEnabled && next.dir) {
      setMirrorBusy(true);
      try {
        const lastSyncAt = await syncCloudMirrorToDir(next.dir);
        setMirror((curr) => ({ ...curr, lastSyncAt }));
        setBanner({ kind: 'success', text: t('cloudMirror.syncSuccess') });
      } catch (err) {
        setBanner({
          kind: 'error',
          text: err instanceof Error ? err.message : String(err),
        });
      } finally {
        setMirrorBusy(false);
      }
    }
  };

  const handleSyncMirrorNow = async () => {
    if (!mirror.dir) return;
    setMirrorBusy(true);
    try {
      const lastSyncAt = await syncCloudMirrorToDir(mirror.dir);
      setMirror((curr) => ({ ...curr, lastSyncAt }));
      setBanner({ kind: 'success', text: t('cloudMirror.syncSuccess') });
    } catch (err) {
      setBanner({
        kind: 'error',
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setMirrorBusy(false);
    }
  };

  const handleRestoreMirror = async () => {
    if (!mirror.dir || !window.confirm(t('cloudMirror.restoreConfirm'))) return;
    setMirrorBusy(true);
    try {
      const res = await restoreFromCloudMirrorDir(mirror.dir);
      setBanner({ kind: 'success', text: t('library.backupSuccess', res) });
      await onRestored();
    } catch (err) {
      setBanner({
        kind: 'error',
        text: t('library.backupError', {
          reason: err instanceof Error ? err.message : String(err),
        }),
      });
    } finally {
      setMirrorBusy(false);
    }
  };

  const handleExport = async () => {
    const blob = await exportGlobalBackupZip();
    const date = new Date().toISOString().slice(0, 10);
    await saveExportBlob(blob, `qcm-trainer-backup-${date}.zip`);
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

      <section className="card stack-md">
        <h2 className="config-section-title">{t('cloudMirror.title')}</h2>
        <p className="muted text-sm" style={{ margin: 0 }}>
          {t('cloudMirror.hint')}
        </p>

        <div
          role="switch"
          tabIndex={0}
          aria-checked={mirror.enabled}
          className="scoring-toggle-banner"
          onClick={() => void handleToggleMirror()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              void handleToggleMirror();
            }
          }}
        >
          <div className="stack-xs" style={{ gap: '2px' }}>
            <strong className="text-sm">{t('cloudMirror.enableLabel')}</strong>
            <span className="muted text-xs">{t('cloudMirror.enableHint')}</span>
          </div>
          <span
            className={`switch-pill ${mirror.enabled ? 'switch-pill--on' : ''}`}
            aria-hidden="true"
          >
            <span className="switch-pill-thumb" />
          </span>
        </div>

        <div className="field-box text-sm">
          <div className="stack-xs" style={{ gap: '2px', minWidth: 0, flex: 1 }}>
            <span>{t('cloudMirror.folderLabel')}</span>
            <span
              className="text-xs muted"
              style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              title={mirror.dir ?? undefined}
            >
              {mirror.dir ?? t('cloudMirror.noFolder')}
            </span>
          </div>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => void handleChooseMirrorDir()}
          >
            <AppIcon name="folder" size={14} />
            <span>{t('cloudMirror.chooseFolder')}</span>
          </button>
        </div>

        <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          <div className="row-wrap" style={{ gap: 'var(--space-2)' }}>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              disabled={!mirror.dir || mirrorBusy}
              onClick={() => void handleSyncMirrorNow()}
            >
              <AppIcon name="rotateCcw" size={14} />
              <span>{t('cloudMirror.syncNow')}</span>
            </button>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              disabled={!mirror.dir || mirrorBusy}
              onClick={() => void handleRestoreMirror()}
            >
              <AppIcon name="upload" size={14} />
              <span>{t('cloudMirror.restoreNow')}</span>
            </button>
          </div>
          <span className="text-xs muted">
            {mirror.lastSyncAt
              ? t('cloudMirror.lastSync', {
                  date: new Date(mirror.lastSyncAt).toLocaleString(),
                })
              : t('cloudMirror.neverSynced')}
          </span>
        </div>
      </section>

      <section className="card stack-md">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 'var(--space-2)' }}>
          <h2 className="config-section-title">{t('updates.title')}</h2>
          <span className="badge">
            {t('updates.currentVersion', { version: updater.currentVersion })}
          </span>
        </div>

        <div className="row-wrap" style={{ gap: 'var(--space-3)' }}>
          {updater.status === 'available' ? (
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => void updater.installUpdate()}
            >
              <AppIcon name="download" size={15} />
              <span>{t('updates.installAndRestart')}</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn btn--secondary"
              disabled={
                updater.status === 'checking' ||
                updater.status === 'downloading' ||
                updater.status === 'restarting'
              }
              onClick={() => void updater.checkForUpdates()}
            >
              <AppIcon name="rotateCcw" size={15} />
              <span>
                {updater.status === 'checking'
                  ? t('updates.checking')
                  : updater.status === 'downloading'
                  ? updater.progressPercent !== null
                    ? t('updates.downloadingPercent', { percent: updater.progressPercent })
                    : t('updates.downloading')
                  : updater.status === 'restarting'
                  ? t('updates.restarting')
                  : t('updates.checkButton')}
              </span>
            </button>
          )}

          {updater.status === 'available' && updater.availableVersion && (
            <span className="badge badge--accent">
              {t('updates.availableBanner', { version: updater.availableVersion })}
            </span>
          )}
          {updater.status === 'upToDate' && (
            <span className="muted text-sm">{t('updates.upToDate')}</span>
          )}
          {updater.status === 'error' && (
            <span className="text-sm" style={{ color: 'var(--color-error-ink)' }}>
              {t('updates.error')}
            </span>
          )}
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
