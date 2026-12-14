import { useQuickActions } from './services/quickActions';
import { useFileSync } from './services/sync';
import { useExchangeLifecycle } from './services/exchange';
import React, { Suspense, lazy } from 'react';
import { AppProvider, useApp } from './store/AppContext';
import { FocusProvider } from './store/FocusContext';
import { ReleaseProvider } from './components/ReleaseNotice';
import { Layout } from './components/Layout';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ToastStack } from './components/ToastStack';
import { FocusFloatingOverlays } from './components/focus/FocusWidget';
import { QuickNotesDrawer } from './components/quick-notes/QuickNotesDrawer';
import { ChaosWebViewModal } from './components/finance/ChaosWebViewModal';
import { LockScreen } from './components/security/LockScreen';
import { HomePage } from './pages/HomePage';

// Carregamento sob demanda (code-splitting por rota) para inicialização rápida
const SettingsPage = lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const WeeklyPlanPage = lazy(() =>
  import('./pages/WeeklyPlanPage').then((m) => ({ default: m.WeeklyPlanPage }))
);
const HabitsPage = lazy(() =>
  import('./pages/HabitsPage').then((m) => ({ default: m.HabitsPage }))
);
const DiaryPage = lazy(() =>
  import('./pages/DiaryPage').then((m) => ({ default: m.DiaryPage }))
);
const YearGoalsPage = lazy(() =>
  import('./pages/YearGoalsPage').then((m) => ({ default: m.YearGoalsPage }))
);
const MonthlyReflectionPage = lazy(() =>
  import('./pages/MonthlyReflectionPage').then((m) => ({ default: m.MonthlyReflectionPage }))
);
const BucketListPage = lazy(() =>
  import('./pages/BucketListPage').then((m) => ({ default: m.BucketListPage }))
);
const TimeCapsulePage = lazy(() =>
  import('./pages/TimeCapsulePage').then((m) => ({ default: m.TimeCapsulePage }))
);
const RetrospectivePage = lazy(() => import('./pages/RetrospectivePage'));
const LifeSummaryPage = lazy(() =>
  import('./pages/LifeSummaryPage').then((m) => ({ default: m.LifeSummaryPage }))
);
const HobbiesPage = lazy(() =>
  import('./pages/HobbiesPage').then((m) => ({ default: m.HobbiesPage }))
);
const ShoppingListPage = lazy(() =>
  import('./pages/ShoppingListPage').then((m) => ({ default: m.ShoppingListPage }))
);
const MonthlyCalculatorPage = lazy(() =>
  import('./pages/MonthlyCalculatorPage').then((m) => ({ default: m.MonthlyCalculatorPage }))
);
const ChaosManagerPage = lazy(() =>
  import('./pages/ChaosManagerPage').then((m) => ({ default: m.ChaosManagerPage }))
);
const TrashPage = lazy(() =>
  import('./pages/TrashPage').then((m) => ({ default: m.TrashPage }))
);
const SectionPlaceholderPage = lazy(() =>
  import('./pages/SectionPlaceholderPage').then((m) => ({ default: m.SectionPlaceholderPage }))
);

const PageLoadingFallback: React.FC = () => (
  <div className="page-container narrow">
    <div className="placeholder-box" style={{ padding: 32 }}>
      <span className="muted">Carregando seção...</span>
    </div>
  </div>
);

const AppRouter: React.FC = () => {
  const {
    ready,
    route,
    setRoute,
    dataRevision,
    searchNavigation,
    securityConfig,
    isAppLocked,
    isDiaryLocked,
    bumpDataRevision,
    unlockApp,
    unlockDiary,
  } = useApp();

  useQuickActions();
  useFileSync(ready && !isAppLocked,bumpDataRevision);
  useExchangeLifecycle(ready, setRoute);
  if (!ready) {
    return (
      <div
        style={{
          height: '100%',
          display: 'grid',
          placeItems: 'center',
          color: 'var(--text-muted)',
        }}
      >
        Carregando Rottontina...
      </div>
    );
  }

  if (isAppLocked) {
    return (
      <>
        <LockScreen config={securityConfig} mode="app" onUnlocked={unlockApp} />
        <ToastStack />
      </>
    );
  }

  const renderPage = () => {
    if (route === 'home') return <HomePage />;
    if (route === 'weekly') return <WeeklyPlanPage />;
    if (route === 'habits') return <HabitsPage />;
    if (route === 'diary') {
      return isDiaryLocked ? (
        <LockScreen config={securityConfig} mode="diary" onUnlocked={unlockDiary} />
      ) : (
        <DiaryPage />
      );
    }
    if (route === 'goals') return <YearGoalsPage />;
    if (route === 'reflection') return <MonthlyReflectionPage />;
    if (route === 'bucket') return <BucketListPage />;
    if (route === 'capsules') return <TimeCapsulePage />;
    if (route === 'retrospective') return <RetrospectivePage />;
    if (route === 'life-summary') return <LifeSummaryPage />;
    if (route === 'shopping') return <ShoppingListPage />;
    if (route === 'calculator') return <MonthlyCalculatorPage />;
    if (route === 'gestor') return <ChaosManagerPage />;
    if (route === 'hobbies') return <HobbiesPage />;
    if (route === 'trash') return <TrashPage />;
    if (route === 'settings') return <SettingsPage />;
    return <SectionPlaceholderPage routeKey={route} />;
  };

  return (
    <ReleaseProvider>
      <Layout>
        <Suspense fallback={<PageLoadingFallback />}>
          <React.Fragment key={`${dataRevision}-${searchNavigation}`}>{renderPage()}</React.Fragment>
        </Suspense>
        <FocusFloatingOverlays />
        <QuickNotesDrawer />
        <ChaosWebViewModal />
        <ConfirmDialog />
        <ToastStack />
      </Layout>
    </ReleaseProvider>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <FocusProvider>
        <AppRouter />
      </FocusProvider>
    </AppProvider>
  );
};

export default App;
