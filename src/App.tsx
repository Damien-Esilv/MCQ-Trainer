import { Suspense, useCallback, useEffect, useState, type DragEvent } from 'react';
import { DEFAULT_SESSION_SETTINGS } from './config/defaults.config';
import {
  buildSessionStateFromAttempt,
  createSessionState,
  type SessionState,
} from './domain/engine/quizEngine';
import type {
  Attempt,
  Folder,
  Question,
  Quiz,
  SessionSettings,
  ThemePreference,
} from './domain/models/quiz';
import type { Locale } from './i18n';
import { triggerAutoMirrorIfEnabled } from './storage/cloudMirrorService';
import { saveExportBlob, type TrashedQuiz } from './storage/tauriStore';
import { listFolders } from './storage/folderRepository';
import { listAllAttempts, listAttemptsByQuiz, saveAttempt } from './storage/historyRepository';
import { getPreference, setPreference } from './storage/preferencesRepository';
import { exportQuizFile, listQuizzes, saveQuiz, toggleQuizFavorite } from './storage/quizRepository';
import { ensureDemoQuizSeeded } from './storage/seedDemo';
import {
  clearSessionDraft,
  hydrateSessionState,
  loadSessionDraft,
  type SessionDraft,
} from './storage/sessionDraftRepository';
import {
  deleteTrashItemForever,
  emptyTrash,
  listTrashItems,
  moveQuizToTrash,
  restoreFromTrash,
} from './storage/trashRepository';
import { AppHeader } from './ui/components/AppHeader';
import { AppOverlays, type ConfirmDialogState } from './ui/components/AppOverlays';
import { useAppUpdater } from './ui/hooks/useAppUpdater';
import { useI18n } from './ui/hooks/useI18n';
import { LibraryView } from './ui/views/LibraryView';
import {
  ExamView,
  QuizConfigView,
  QuizDetailView,
  ResultsView,
  SettingsView,
  StatsView,
  TrashView,
} from './ui/views/lazyViews';

type Screen =
  | { name: 'library' }
  | { name: 'detail'; quizId: string }
  | { name: 'stats' }
  | { name: 'settings' }
  | { name: 'trash' }
  | { name: 'config'; quiz: Quiz }
  | { name: 'exam'; quiz: Quiz; session: SessionState; initialRemainingSeconds?: number }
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

export function App() {
  const { t, setLocale } = useI18n();
  const updater = useAppUpdater();
  const [themePref, setThemePref] = useState<ThemePreference>('auto');
  const [blurOnPause, setBlurOnPause] = useState(true);
  const [effectiveTheme, setEffectiveTheme] = useState<'light' | 'dark'>(() => resolveTheme('auto'));
  const [ready, setReady] = useState(false);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [trashItems, setTrashItems] = useState<TrashedQuiz[]>([]);
  const [startupDraft, setStartupDraft] = useState<SessionDraft | null>(null);
  const [favoriteSettings, setFavoriteSettings] = useState<SessionSettings>(DEFAULT_SESSION_SETTINGS);
  const [screen, setScreen] = useState<Screen>({ name: 'library' });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [globalDraggingFile, setGlobalDraggingFile] = useState(false);
  const [droppedFile, setDroppedFile] = useState<File | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmDialogState | null>(null);

  useEffect(() => {
    document.title = t('app.name');
  }, [t]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [screen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (screen.name === 'exam') return;
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen.name]);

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
    (async () => {
      try {
        await ensureDemoQuizSeeded();
        const [savedTheme, savedLocale, savedSettings, savedBlurOnPause, savedDraft] =
          await Promise.all([
            getPreference<ThemePreference>('theme'),
            getPreference<Locale>('locale'),
            getPreference<SessionSettings>('favoriteSettings'),
            getPreference<boolean>('blurOnPause'),
            loadSessionDraft(),
          ]);
        if (!mounted) return;
        if (savedTheme === 'auto' || savedTheme === 'light' || savedTheme === 'dark') {
          setThemePref(savedTheme);
        }
        if (savedLocale === 'fr' || savedLocale === 'en') setLocale(savedLocale);
        if (savedSettings) setFavoriteSettings(savedSettings);
        if (typeof savedBlurOnPause === 'boolean') setBlurOnPause(savedBlurOnPause);
        if (savedDraft) setStartupDraft(savedDraft);
        await refreshLibrary();
      } catch (err) {
        console.error('Initialization error:', err);
      } finally {
        if (mounted) setReady(true);
      }
    })();
    return () => {
      mounted = false;
    };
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

  const refreshAfterMutation = useCallback(async () => {
    await refreshLibrary();
    void triggerAutoMirrorIfEnabled();
  }, [refreshLibrary]);

  const handleExamFinish = async (quiz: Quiz, attempt: Attempt, finalState: SessionState) => {
    const isSyntheticSession =
      quiz.id.startsWith('folder_review_') || quiz.id.startsWith('mix_session_');
    let history: Attempt[] = [];
    if (!isSyntheticSession) {
      await saveAttempt(attempt);
      const [loadedHistory] = await Promise.all([listAttemptsByQuiz(quiz.id), refreshLibrary()]);
      history = loadedHistory;
    }
    void triggerAutoMirrorIfEnabled();
    setScreen({ name: 'results', quiz, attempt, session: finalState, history });
  };

  const handleUpdateQuestion = async (quiz: Quiz, updatedQuestion: Question) => {
    const updatedQuiz: Quiz = {
      ...quiz,
      questions: quiz.questions.map((q) => (q.id === updatedQuestion.id ? updatedQuestion : q)),
      updatedAt: Date.now(),
    };
    await saveQuiz(updatedQuiz);
    await refreshAfterMutation();
    setScreen((curr) => {
      if (curr.name !== 'results' || curr.quiz.id !== quiz.id) return curr;
      return {
        ...curr,
        quiz: updatedQuiz,
        session: {
          ...curr.session,
          questions: curr.session.questions.map((q) =>
            q.id === updatedQuestion.id ? updatedQuestion : q
          ),
        },
      };
    });
  };

  const isExamScreen = screen.name === 'exam';
  const detailQuiz =
    screen.name === 'detail' ? quizzes.find((q) => q.id === screen.quizId) : undefined;

  const handleGlobalDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (screen.name !== 'library') return;
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    setGlobalDraggingFile(true);
  };

  const handleGlobalDrop = (e: DragEvent<HTMLDivElement>) => {
    setGlobalDraggingFile(false);
    if (screen.name !== 'library') return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      e.preventDefault();
      setDroppedFile(file);
    }
  };

  return (
    <div
      className="app-shell"
      onDragOver={handleGlobalDragOver}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setGlobalDraggingFile(false);
      }}
      onDrop={handleGlobalDrop}
    >
      <AppHeader
        screenName={screen.name}
        isExamScreen={isExamScreen}
        trashCount={trashItems.length}
        effectiveTheme={effectiveTheme}
        updater={updater}
        onNavigate={(name) => setScreen({ name } as Screen)}
        onToggleTheme={handleToggleHeaderTheme}
      />

      <main className={`app-main ${isExamScreen ? 'app-main--exam' : ''}`}>
        {!ready ? (
          <div className="stack-md">
            <p className="muted">{t('common.loading')}</p>
          </div>
        ) : (
          <Suspense fallback={<p className="muted">{t('common.loading')}</p>}>
            {screen.name === 'library' ? (
              <LibraryView
                quizzes={quizzes}
                folders={folders}
                attempts={attempts}
                externalImportFile={droppedFile}
                onClearExternalImportFile={() => setDroppedFile(null)}
                onRefresh={refreshAfterMutation}
                onSelectQuiz={(quiz) => setScreen({ name: 'config', quiz })}
                onStartFolderReview={(reviewQuiz) => setScreen({ name: 'config', quiz: reviewQuiz })}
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
                  await saveExportBlob(blob, filename);
                }}
                onToggleFavorite={async (quiz) => {
                  await toggleQuizFavorite(quiz.id);
                  await refreshAfterMutation();
                }}
                onUpdateQuestion={handleUpdateQuestion}
                onDelete={(quiz) =>
                  setConfirmState({
                    title: t('common.delete'),
                    message: t('library.deleteQuizConfirm', { title: quiz.title }),
                    danger: true,
                    onConfirm: async () => {
                      await moveQuizToTrash(quiz.id);
                      await refreshAfterMutation();
                      setScreen({ name: 'library' });
                    },
                  })
                }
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
                updater={updater}
                onChangeTheme={handleSetTheme}
                onChangeLocale={handleSetLocale}
                onChangeBlurOnPause={handleSetBlurOnPause}
                onOpenTrash={() => setScreen({ name: 'trash' })}
                onRestored={refreshAfterMutation}
              />
            ) : screen.name === 'trash' ? (
              <TrashView
                items={trashItems}
                onRestore={async (id) => {
                  await restoreFromTrash(id);
                  await refreshAfterMutation();
                }}
                onDeleteForever={async (id, title) => {
                  setConfirmState({
                    title: t('trash.deleteForever'),
                    message: t('trash.deleteForeverConfirm', { title }),
                    danger: true,
                    onConfirm: async () => {
                      await deleteTrashItemForever(id);
                      await refreshAfterMutation();
                    },
                  });
                }}
                onEmptyTrash={async () => {
                  setConfirmState({
                    title: t('trash.emptyTrash'),
                    message: t('trash.emptyTrashConfirm'),
                    danger: true,
                    onConfirm: async () => {
                      await emptyTrash();
                      await refreshAfterMutation();
                    },
                  });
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
                initialRemainingSeconds={screen.initialRemainingSeconds}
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
                backLabel={screen.returnTo === 'detail' ? t('results.backToDetail') : undefined}
                onUpdateQuestion={(updated) => handleUpdateQuestion(screen.quiz, updated)}
                onRetryMissed={(missedIds) =>
                  void startSession(screen.quiz, screen.session.settings, missedIds)
                }
                onRetryAll={() => void startSession(screen.quiz, screen.session.settings)}
                onBackToLibrary={() => {
                  if (screen.returnTo === 'detail') setScreen({ name: 'detail', quizId: screen.quiz.id });
                  else if (screen.returnTo === 'stats') setScreen({ name: 'stats' });
                  else setScreen({ name: 'library' });
                }}
              />
            ) : null}
          </Suspense>
        )}
      </main>

      <AppOverlays
        globalDraggingFile={globalDraggingFile}
        paletteOpen={paletteOpen}
        quizzes={quizzes}
        folders={folders}
        confirmState={confirmState}
        startupDraft={startupDraft}
        ready={ready}
        isExamScreen={isExamScreen}
        updater={updater}
        onClosePalette={() => setPaletteOpen(false)}
        onStartQuiz={(quiz) => setScreen({ name: 'config', quiz })}
        onOpenQuizDetail={(quiz) => setScreen({ name: 'detail', quizId: quiz.id })}
        onNavigate={(name) => setScreen({ name } as Screen)}
        onToggleTheme={() => void handleToggleHeaderTheme()}
        onClearConfirm={() => setConfirmState(null)}
        onResumeDraft={(draft) => {
          setStartupDraft(null);
          setScreen({
            name: 'exam',
            quiz: draft.quiz,
            session: hydrateSessionState(draft.session),
            initialRemainingSeconds: draft.remainingSeconds,
          });
        }}
        onDiscardDraft={async () => {
          setStartupDraft(null);
          await clearSessionDraft();
        }}
      />
    </div>
  );
}

export default App;
