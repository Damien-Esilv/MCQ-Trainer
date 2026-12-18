import { invoke } from '@tauri-apps/api/core';
import { exportGlobalBackupZip, importGlobalBackup } from './backupService';
import { getPreference, setPreference } from './preferencesRepository';

export const MIRROR_FILENAME = 'mcq-trainer-mirror-latest.zip';

export interface CloudMirrorConfig {
  enabled: boolean;
  dir: string | null;
  lastSyncAt: number | null;
}

export async function getCloudMirrorConfig(): Promise<CloudMirrorConfig> {
  const [enabled, dir, lastSyncAt] = await Promise.all([
    getPreference<boolean>('cloudMirrorEnabled'),
    getPreference<string | null>('cloudMirrorDir'),
    getPreference<number | null>('cloudMirrorLastSyncAt'),
  ]);
  return {
    enabled: Boolean(enabled),
    dir: typeof dir === 'string' && dir.trim() ? dir : null,
    lastSyncAt: typeof lastSyncAt === 'number' ? lastSyncAt : null,
  };
}

export async function saveCloudMirrorConfig(patch: Partial<CloudMirrorConfig>): Promise<CloudMirrorConfig> {
  if (typeof patch.enabled === 'boolean') {
    await setPreference('cloudMirrorEnabled', patch.enabled);
  }
  if (patch.dir !== undefined) {
    await setPreference('cloudMirrorDir', patch.dir);
  }
  if (patch.lastSyncAt !== undefined) {
    await setPreference('cloudMirrorLastSyncAt', patch.lastSyncAt);
  }
  return getCloudMirrorConfig();
}

export async function syncCloudMirrorToDir(dir: string): Promise<number> {
  const blob = await exportGlobalBackupZip();
  const buf = await blob.arrayBuffer();
  await invoke('mirror_write_backup', new Uint8Array(buf), {
    headers: { 'x-mirror-dir': encodeURIComponent(dir) },
  });
  const now = Date.now();
  await setPreference('cloudMirrorLastSyncAt', now);
  return now;
}

let autoMirrorTimer: ReturnType<typeof setTimeout> | null = null;

export async function triggerAutoMirrorIfEnabled(): Promise<void> {
  if (autoMirrorTimer) {
    clearTimeout(autoMirrorTimer);
  }
  autoMirrorTimer = setTimeout(() => {
    autoMirrorTimer = null;
    void (async () => {
      try {
        const cfg = await getCloudMirrorConfig();
        if (!cfg.enabled || !cfg.dir) return;
        await syncCloudMirrorToDir(cfg.dir);
      } catch {
        // Silencieux en arrière-plan si le dossier cloud est temporairement indisponible
      }
    })();
  }, 6000);
}

export async function restoreFromCloudMirrorDir(
  dir: string
): Promise<{ quizzes: number; folders: number }> {
  const buf = await invoke<ArrayBuffer>('mirror_read_backup', { dir });
  const file = new File([buf], MIRROR_FILENAME, { type: 'application/zip' });
  return importGlobalBackup(file);
}
