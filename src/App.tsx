import { useCallback, useEffect, useState } from 'react';
import { ASSETS } from './assets/assets.registry';
import { DEFAULT_SESSION_SETTINGS } from './config/defaults.config';
import { buildSessionStateFromAttempt, createSessionState, type SessionState } from './domain/engine/quizEngine';
import type {
  Attempt,
  Folder,
  Quiz,
  SessionSettings,
  ThemePreference,
} from './domain/models/quiz';
import type { Locale } from './i18n';
import { onDbBlocked, type TrashedQuiz } from './storage/db';
import { listFolders } from './storage/folderRepository';
import { listAllAttempts, listAttemptsByQuiz, saveAttempt } from './storage/historyRepository';
import { getPreference, setPreference } from './storage/preferencesRepository';
import { exportQuizFile, listQuizzes } from './storage/quizRepository';
import { ensureDemoQuizSeeded } from './storage/seedDemo';
import {
  deleteTrashItemForever,
  emptyTrash,
  listTrashItems,
  moveQuizToTrash,
  restoreFromTrash,
} from './storage/trashRepository';
import { AppIcon } from './ui/components/AppIcon';
import { useI18n } from './ui/hooks/useI18n';
import { ExamView } from './ui/views/ExamView';
import { LibraryView } from './ui/views/LibraryView';
import { QuizConfigView } from './ui/views/QuizConfigView';
import { QuizDetailView } from './ui/views/QuizDetailView';
import { ResultsView } from './ui/views/ResultsView';
import { SettingsView } from './ui/views/SettingsView';
import { StatsView } from './ui/views/StatsView';
import { TrashView } from './ui/views/TrashView';

type Screen =
  | { name: 'library' }
  | { name: 'detail'; quizId: string }
  | { name: 'stats' }
  | { name: 'settings' }
  | { name: 'trash' }
  | { name: 'config'; quiz: Quiz }
  | { name: 'exam'; quiz: Quiz; session: SessionState }
  | {
      name: 'results';
      quiz: Quiz;
      attempt: Attempt;
      session: SessionState;
      history: Attempt[];
      isReviewOnly?: boolean;
      returnTo?: 'library' | 'detail' | 'stats';
    };

function resolveTheme(pref: ThemePreference): 'light' | 'dark' {
  if (pref === 'light' || pref === 'dark') return pref;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'light';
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

export function App() {
  const { t, setLocale } = useI18n();
  const [themePref, setThemePref] = useState<ThemePreference>('auto');
  const [blurOnPause, setBlurOnPause] = useState(true);
  const [effectiveTheme, setEffectiveTheme] = useState<'light' | 'dark'>(() =>
    resolveTheme('auto')
  );
  const [ready, setReady] = useState(false);
  const [dbBlockedWarning, setDbBlockedWarning] = useState(false);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [trashItems, setTrashItems] = useState<TrashedQuiz[]>([]);
  const [favoriteSettings, setFavoriteSettings] = useState<SessionSettings>(
    DEFAULT_SESSION_SETTINGS
  );
  const [screen, setScreen] = useState<Screen>({ name: 'library' });

  useEffect(() => {
    document.title = t('app.name');
  }, [t]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [screen]);

  useEffect(() => {
    const apply = () => {
      const resolved = resolveTheme(themePref);
      setEffectiveTheme(resolved);
      document.documentElement.setAttribute('data-theme', resolved);
    };
    apply();

    if (themePref !== 'auto' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [themePref]);

  const refreshLibrary = useCallback(async () => {
    const [qList, fList, aList, trList] = await Promise.all([
      listQuizzes(),
      listFolders(),
      listAllAttempts(),
      listTrashItems(),
    ]);
    setQuizzes(qList);
    setFolders(fList);
    setAttempts(aList);
    setTrashItems(trList);
  }, []);

  useEffect(() => {
    let mounted = true;
    const unsubBlocked = onDbBlocked(() => {
      if (mounted) setDbBlockedWarning(true);
    });
    const slowTimer = window.setTimeout(() => {
      if (mounted) setDbBlockedWarning(true);
    }, 3500);

    (async () => {
      try {
        await ensureDemoQuizSeeded();
        const [savedTheme, savedLocale, savedSettings, savedBlurOnPause] = await Promise.all([
          getPreference<ThemePreference>('theme'),
          getPreference<Locale>('locale'),
          getPreference<SessionSettings>('favoriteSettings'),
          getPreference<boolean>('blurOnPause'),
        ]);
        if (!mounted) return;
        if (savedTheme === 'auto' || savedTheme === 'light' || savedTheme === 'dark') {
          setThemePref(savedTheme);
        }
        if (savedLocale === 'fr' || savedLocale === 'en') {
          setLocale(savedLocale);
        }
        if (savedSettings) {
          setFavoriteSettings(savedSettings);
        }
        if (typeof savedBlurOnPause === 'boolean') {
          setBlurOnPause(savedBlurOnPause);
        }
        await refreshLibrary();
      } catch (err) {
        console.error('Initialization error:', err);
      } finally {
        window.clearTimeout(slowTimer);
        if (mounted) {
          setDbBlockedWarning(false);
          setReady(true);
        }
      }
    })();

    return () => {
      mounted = false;
      window.clearTimeout(slowTimer);
      unsubBlocked();
    };
    // Initialisation unique au montage (setLocale et refreshLibrary sont stables)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSetTheme = async (pref: ThemePreference) => {
    setThemePref(pref);
    await setPreference('theme', pref);
  };

  const handleToggleHeaderTheme = async () => {
    const next: ThemePreference = effectiveTheme === 'light' ? 'dark' : 'light';
    await handleSetTheme(next);
  };

  const handleSetLocale = async (next: Locale) => {
    setLocale(next);
    await setPreference('locale', next);
  };

  const handleSetBlurOnPause = async (next: boolean) => {
    setBlurOnPause(next);
    await setPreference('blurOnPause', next);
  };

  const openAttemptReview = async (
    quiz: Quiz,
    attempt: Attempt,
    returnTo: 'library' | 'detail' | 'stats'
  ) => {
    const history = await listAttemptsByQuiz(quiz.id);
    const session = buildSessionStateFromAttempt(quiz, attempt);
    setScreen({
      name: 'results',
      quiz,
      attempt,
      session,
      history,
      isReviewOnly: true,
      returnTo,
    });
  };

  const startSession = async (
    quiz: Quiz,
    settings: SessionSettings,
    onlyQuestionIds?: string[]
  ) => {
    setFavoriteSettings(settings);
    await setPreference('favoriteSettings', settings);
    const session = createSessionState(quiz, settings, { onlyQuestionIds });
    setScreen({ name: 'exam', quiz, session });
  };

  const handleExamFinish = async (
    quiz: Quiz,
    attempt: Attempt,
    finalState: SessionState
  ) => {
    await saveAttempt(attempt);
    const [history] = await Promise.all([
      listAttemptsByQuiz(quiz.id),
      refreshLibrary(),
    ]);
    setScreen({
      name: 'results',
      quiz,
      attempt,
      session: finalState,
      history,
    });
  };

  const isExamScreen = screen.name === 'exam';
  const detailQuiz =
    screen.name === 'detail' ? quizzes.find((q) => q.id === screen.quizId) : undefined;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="header-left">
            <button
              type="button"
              className="brand-link"
              onClick={() => setScreen({ name: 'library' })}
            >
              <img src={ASSETS.brand.logo} alt="" className="brand-logo" />
              <span className="brand-title">{t('app.name')}</span>
            </button>

            {!isExamScreen && (
              <nav className="header-nav" aria-label={t('app.name')}>
                <button
                  type="button"
                  className={`btn btn--sm ${
                    screen.name === 'library' || screen.name === 'detail'
                      ? 'btn--accent'
                      : 'btn--secondary'
                  }`}
                  onClick={() => setScreen({ name: 'library' })}
                >
                  <AppIcon name="folder" size={14} />
                  <span>{t('nav.library')}</span>
                </button>
                <button
                  type="button"
                  className={`btn btn--sm ${
                    screen.name === 'stats' ? 'btn--accent' : 'btn--secondary'
                  }`}
                  onClick={() => setScreen({ name: 'stats' })}
                >
                  <AppIcon name="barChart" size={14} />
                  <span>{t('nav.stats')}</span>
                </button>
                <button
                  type="button"
                  className={`btn btn--sm ${
                    screen.name === 'trash' ? 'btn--accent' : 'btn--secondary'
                  }`}
                  onClick={() => setScreen({ name: 'trash' })}
                >
                  <AppIcon name="trash" size={14} />
                  <span>
                    {t('nav.trash')}
                    {trashItems.length > 0 ? ` (${trashItems.length})` : ''}
                  </span>
                </button>
              </nav>
            )}
          </div>

          <div className="header-actions">
            {!isExamScreen && (
              <button
                type="button"
                className={`btn btn--icon ${
                  screen.name === 'settings' ? 'btn--accent' : 'btn--secondary'
                }`}
                onClick={() => setScreen({ name: 'settings' })}
                title={t('nav.settings')}
                aria-label={t('nav.settings')}
              >
                <AppIcon name="settings" size={16} />
              </button>
            )}
            <button
              type="button"
              className="btn btn--secondary btn--icon"
              onClick={() => void handleToggleHeaderTheme()}
              title={effectiveTheme === 'light' ? t('app.themeDark') : t('app.themeLight')}
              aria-label={effectiveTheme === 'light' ? t('app.themeDark') : t('app.themeLight')}
            >
              <AppIcon name={effectiveTheme === 'light' ? 'moon' : 'sun'} size={16} />
            </button>
          </div>
        </div>
      </header>

      <main className={`app-main ${isExamScreen ? 'app-main--exam' : ''}`}>
        {!ready ? (
          <div className="stack-md">
            <p className="muted">{t('common.loading')}</p>
            {dbBlockedWarning && (
              <div className="alert-banner alert-banner--warning">
                {t('app.dbBlocked')}
              </div>
            )}
          </div>
        ) : screen.name === 'library' ? (
          <LibraryView
            quizzes={quizzes}
            folders={folders}
            attempts={attempts}
            onRefresh={refreshLibrary}
            onSelectQuiz={(quiz) => setScreen({ name: 'config', quiz })}
            onOpenDetail={(quiz) => setScreen({ name: 'detail', quizId: quiz.id })}
            onReviewAttempt={(quiz, att) => void openAttemptReview(quiz, att, 'library')}
          />
        ) : screen.name === 'detail' && detailQuiz ? (
          <QuizDetailView
            quiz={detailQuiz}
            folders={folders}
            attempts={attempts.filter((a) => a.quizId === detailQuiz.id)}
            onBack={() => setScreen({ name: 'library' })}
            onConfigure={(quiz) => setScreen({ name: 'config', quiz })}
            onRetryMissed={(quiz, missedIds) =>
              void startSession(quiz, favoriteSettings, missedIds)
            }
            onReviewAttempt={(quiz, att) => void openAttemptReview(quiz, att, 'detail')}
            onExport={async (quiz, fmt) => {
              const { blob, filename } = await exportQuizFile(quiz, fmt);
              triggerDownload(blob, filename);
            }}
            onDelete={async (quiz) => {
              if (!window.confirm(t('library.deleteQuizConfirm', { title: quiz.title }))) {
                return;
              }
              await moveQuizToTrash(quiz.id);
              await refreshLibrary();
              setScreen({ name: 'library' });
            }}
          />
        ) : screen.name === 'stats' ? (
          <StatsView
            quizzes={quizzes}
            folders={folders}
            attempts={attempts}
            onOpenQuizDetail={(quiz) => setScreen({ name: 'detail', quizId: quiz.id })}
            onReviewAttempt={(quiz, att) => void openAttemptReview(quiz, att, 'stats')}
          />
        ) : screen.name === 'settings' ? (
          <SettingsView
            themePreference={themePref}
            blurOnPause={blurOnPause}
            trashCount={trashItems.length}
            onChangeTheme={handleSetTheme}
            onChangeLocale={handleSetLocale}
            onChangeBlurOnPause={handleSetBlurOnPause}
            onOpenTrash={() => setScreen({ name: 'trash' })}
            onRestored={refreshLibrary}
          />
        ) : screen.name === 'trash' ? (
          <TrashView
            items={trashItems}
            onRestore={async (id) => {
              await restoreFromTrash(id);
              await refreshLibrary();
            }}
            onDeleteForever={async (id, title) => {
              if (!window.confirm(t('trash.deleteForeverConfirm', { title }))) return;
              await deleteTrashItemForever(id);
              await refreshLibrary();
            }}
            onEmptyTrash={async () => {
              if (!window.confirm(t('trash.emptyTrashConfirm'))) return;
              await emptyTrash();
              await refreshLibrary();
            }}
          />
        ) : screen.name === 'config' ? (
          <QuizConfigView
            quiz={screen.quiz}
            initialSettings={favoriteSettings}
            onBack={() => setScreen({ name: 'library' })}
            onStart={(settings) => void startSession(screen.quiz, settings)}
          />
        ) : screen.name === 'exam' ? (
          <ExamView
            quiz={screen.quiz}
            initialState={screen.session}
            blurOnPause={blurOnPause}
            onQuit={() => setScreen({ name: 'library' })}
            onFinish={(attempt, finalState) =>
              void handleExamFinish(screen.quiz, attempt, finalState)
            }
          />
        ) : screen.name === 'results' ? (
          <ResultsView
            quiz={screen.quiz}
            attempt={screen.attempt}
            sessionState={screen.session}
            historyAttempts={screen.history}
            isReviewOnly={screen.isReviewOnly}
            backLabel={
              screen.returnTo === 'detail' ? t('results.backToDetail') : undefined
            }
            onRetryMissed={(missedIds) =>
              void startSession(screen.quiz, screen.session.settings, missedIds)
            }
            onRetryAll={() =>
              void startSession(screen.quiz, screen.session.settings)
            }
            onBackToLibrary={() => {
              if (screen.returnTo === 'detail') {
                setScreen({ name: 'detail', quizId: screen.quiz.id });
              } else if (screen.returnTo === 'stats') {
                setScreen({ name: 'stats' });
              } else {
                setScreen({ name: 'library' });
              }
            }}
          />
        ) : (
          <LibraryView
            quizzes={quizzes}
            folders={folders}
            attempts={attempts}
            onRefresh={refreshLibrary}
            onSelectQuiz={(quiz) => setScreen({ name: 'config', quiz })}
            onOpenDetail={(quiz) => setScreen({ name: 'detail', quizId: quiz.id })}
            onReviewAttempt={(quiz, att) => void openAttemptReview(quiz, att, 'library')}
          />
        )}
      </main>
    </div>
  );
}

export default App;
