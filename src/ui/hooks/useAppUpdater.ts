import { useCallback, useEffect, useRef, useState } from 'react';
import { getVersion } from '@tauri-apps/api/app';
import { relaunch } from '@tauri-apps/plugin-process';
import { check, type Update } from '@tauri-apps/plugin-updater';

export type UpdaterStatus =
  | 'idle'
  | 'checking'
  | 'upToDate'
  | 'available'
  | 'downloading'
  | 'restarting'
  | 'error';

export interface AppUpdaterState {
  currentVersion: string;
  status: UpdaterStatus;
  availableVersion: string | null;
  progressPercent: number | null;
  modalOpen: boolean;
  openUpdateModal: () => void;
  closeUpdateModal: () => void;
  checkForUpdates: () => Promise<void>;
  installUpdate: () => Promise<void>;
}

export function useAppUpdater(): AppUpdaterState {
  const [currentVersion, setCurrentVersion] = useState('1.1.1');
  const [status, setStatus] = useState<UpdaterStatus>('idle');
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const [progressPercent, setProgressPercent] = useState<number | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const pendingRef = useRef<Update | null>(null);

  useEffect(() => {
    let mounted = true;
    getVersion()
      .then((ver) => {
        if (mounted && ver) setCurrentVersion(ver);
      })
      .catch(() => {});

    // Silent background check at launch: opens optional prompt modal only if an update exists
    check({ timeout: 8000 })
      .then((update) => {
        if (!mounted || !update) return;
        pendingRef.current = update;
        setAvailableVersion(update.version);
        setStatus('available');
        setModalOpen(true);
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  const checkForUpdates = useCallback(async () => {
    setStatus('checking');
    try {
      const update = await check({ timeout: 10000 });
      if (update) {
        pendingRef.current = update;
        setAvailableVersion(update.version);
        setStatus('available');
      } else {
        pendingRef.current = null;
        setAvailableVersion(null);
        setStatus('upToDate');
      }
    } catch {
      setStatus('error');
    }
  }, []);

  const installUpdate = useCallback(async () => {
    const update = pendingRef.current;
    if (!update) return;
    setStatus('downloading');
    setProgressPercent(0);
    let contentLength = 0;
    let downloaded = 0;

    try {
      await update.downloadAndInstall((event) => {
        if (event.event === 'Started') {
          contentLength = event.data.contentLength ?? 0;
          downloaded = 0;
          setProgressPercent(0);
        } else if (event.event === 'Progress') {
          downloaded += event.data.chunkLength;
          if (contentLength > 0) {
            setProgressPercent(Math.min(100, Math.round((downloaded / contentLength) * 100)));
          }
        } else if (event.event === 'Finished') {
          setProgressPercent(100);
        }
      });
      setStatus('restarting');
      await relaunch();
    } catch {
      setStatus('error');
    }
  }, []);

  const openUpdateModal = useCallback(() => setModalOpen(true), []);
  const closeUpdateModal = useCallback(() => setModalOpen(false), []);

  return {
    currentVersion,
    status,
    availableVersion,
    progressPercent,
    modalOpen,
    openUpdateModal,
    closeUpdateModal,
    checkForUpdates,
    installUpdate,
  };
}
