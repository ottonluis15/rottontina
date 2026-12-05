import React from 'react';
import { AppProvider, useApp } from './store/AppContext';
import { FocusProvider } from './store/FocusContext';
import { Layout } from './components/Layout';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ToastStack } from './components/ToastStack';
import { FocusFloatingOverlays } from './components/focus/FocusWidget';
import { ChaosWebViewModal } from './components/finance/ChaosWebViewModal';
import { HomePage } from './pages/HomePage';
import { SettingsPage } from './pages/SettingsPage';
import { WeeklyPlanPage } from './pages/WeeklyPlanPage';
import { HabitsPage } from './pages/HabitsPage';
import { DiaryPage } from './pages/DiaryPage';
import { YearGoalsPage } from './pages/YearGoalsPage';
import { MonthlyReflectionPage } from './pages/MonthlyReflectionPage';
import { BucketListPage } from './pages/BucketListPage';
import { TimeCapsulePage } from './pages/TimeCapsulePage';
import { LifeSummaryPage } from './pages/LifeSummaryPage';
import { HobbiesPage } from './pages/HobbiesPage';
import { ShoppingListPage } from './pages/ShoppingListPage';
import { MonthlyCalculatorPage } from './pages/MonthlyCalculatorPage';
import { ChaosManagerPage } from './pages/ChaosManagerPage';
import { SectionPlaceholderPage } from './pages/SectionPlaceholderPage';

const AppRouter: React.FC = () => {
  const { ready, route } = useApp();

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

  const renderPage = () => {
    if (route === 'home') return <HomePage />;
    if (route === 'weekly') return <WeeklyPlanPage />;
    if (route === 'habits') return <HabitsPage />;
    if (route === 'diary') return <DiaryPage />;
    if (route === 'goals') return <YearGoalsPage />;
    if (route === 'reflection') return <MonthlyReflectionPage />;
    if (route === 'bucket') return <BucketListPage />;
    if (route === 'capsules') return <TimeCapsulePage />;
    if (route === 'life-summary') return <LifeSummaryPage />;
    if (route === 'shopping') return <ShoppingListPage />;
    if (route === 'calculator') return <MonthlyCalculatorPage />;
    if (route === 'gestor') return <ChaosManagerPage />;
    if (route === 'hobbies') return <HobbiesPage />;
    if (route === 'settings') return <SettingsPage />;
    return <SectionPlaceholderPage routeKey={route} />;
  };

  return (
    <Layout>
      {renderPage()}
      <FocusFloatingOverlays />
      <ChaosWebViewModal />
      <ConfirmDialog />
      <ToastStack />
    </Layout>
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
