import { lazy } from 'react';

export const ExamView = lazy(() =>
  import('./ExamView').then((m) => ({ default: m.ExamView }))
);
export const QuizConfigView = lazy(() =>
  import('./QuizConfigView').then((m) => ({ default: m.QuizConfigView }))
);
export const QuizDetailView = lazy(() =>
  import('./QuizDetailView').then((m) => ({ default: m.QuizDetailView }))
);
export const ResultsView = lazy(() =>
  import('./ResultsView').then((m) => ({ default: m.ResultsView }))
);
export const SettingsView = lazy(() =>
  import('./SettingsView').then((m) => ({ default: m.SettingsView }))
);
export const StatsView = lazy(() =>
  import('./StatsView').then((m) => ({ default: m.StatsView }))
);
export const TrashView = lazy(() =>
  import('./TrashView').then((m) => ({ default: m.TrashView }))
);
