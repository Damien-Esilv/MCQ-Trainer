import { ASSETS } from '../../assets/assets.registry';
import { useI18n } from '../hooks/useI18n';
import type { AppUpdaterState } from '../hooks/useAppUpdater';
import { AppIcon } from './AppIcon';

export type ActiveNavScreen = 'library' | 'detail' | 'stats' | 'settings' | 'trash' | 'config' | 'exam' | 'results';

interface AppHeaderProps {
  screenName: ActiveNavScreen;
  isExamScreen: boolean;
  trashCount: number;
  effectiveTheme: 'light' | 'dark';
  updater: AppUpdaterState;
  onNavigate: (name: 'library' | 'stats' | 'trash' | 'settings') => void;
  onToggleTheme: () => Promise<void>;
}

export function AppHeader({
  screenName,
  isExamScreen,
  trashCount,
  effectiveTheme,
  updater,
  onNavigate,
  onToggleTheme,
}: AppHeaderProps) {
  const { t } = useI18n();
  const hasUpdateBadge =
    !isExamScreen &&
    (updater.status === 'available' ||
      updater.status === 'downloading' ||
      updater.status === 'restarting') &&
    Boolean(updater.availableVersion);

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <div className="header-left">
          <button
            type="button"
            className="brand-link"
            onClick={() => onNavigate('library')}
          >
            <img src={ASSETS.brand.logo} alt="" className="brand-logo" />
            <span className="brand-title">{t('app.name')}</span>
          </button>

          {!isExamScreen && (
            <nav className="header-nav" aria-label={t('app.name')}>
              <button
                type="button"
                className={`btn btn--sm ${
                  screenName === 'library' || screenName === 'detail'
                    ? 'btn--accent'
                    : 'btn--secondary'
                }`}
                onClick={() => onNavigate('library')}
              >
                <AppIcon name="folder" size={14} />
                <span>{t('nav.library')}</span>
              </button>
              <button
                type="button"
                className={`btn btn--sm ${
                  screenName === 'stats' ? 'btn--accent' : 'btn--secondary'
                }`}
                onClick={() => onNavigate('stats')}
              >
                <AppIcon name="barChart" size={14} />
                <span>{t('nav.stats')}</span>
              </button>
              <button
                type="button"
                className={`btn btn--sm ${
                  screenName === 'trash' ? 'btn--accent' : 'btn--secondary'
                }`}
                onClick={() => onNavigate('trash')}
              >
                <AppIcon name="trash" size={14} />
                <span>
                  {t('nav.trash')}
                  {trashCount > 0 ? ` (${trashCount})` : ''}
                </span>
              </button>
            </nav>
          )}
        </div>

        <div className="header-actions">
          {hasUpdateBadge && (
            <button
              type="button"
              className="header-update-pill"
              onClick={updater.openUpdateModal}
              title={t('updates.availableBanner', { version: updater.availableVersion ?? '' })}
            >
              <AppIcon name="download" size={13} />
              <span>
                {t('updates.headerBadge', { version: updater.availableVersion ?? '' })}
              </span>
            </button>
          )}

          {!isExamScreen && (
            <button
              type="button"
              className={`btn btn--icon ${
                screenName === 'settings' ? 'btn--accent' : 'btn--secondary'
              }`}
              onClick={() => onNavigate('settings')}
              title={t('nav.settings')}
              aria-label={t('nav.settings')}
            >
              <AppIcon name="settings" size={16} />
            </button>
          )}
          <button
            type="button"
            className="btn btn--secondary btn--icon"
            onClick={() => void onToggleTheme()}
            title={effectiveTheme === 'light' ? t('app.themeDark') : t('app.themeLight')}
            aria-label={effectiveTheme === 'light' ? t('app.themeDark') : t('app.themeLight')}
          >
            <AppIcon name={effectiveTheme === 'light' ? 'moon' : 'sun'} size={16} />
          </button>
        </div>
      </div>
    </header>
  );
}
