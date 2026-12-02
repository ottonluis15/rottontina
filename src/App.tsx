import React from 'react';
import { AppProvider, useApp } from './store/AppContext';
import { Layout } from './components/Layout';
import { GlobalOverlays } from './components/ConfirmDialog';
import { QuickSearchModal } from './components/QuickSearchModal';
import { HomePage } from './pages/HomePage';
import { HobbyPage } from './pages/HobbyPage';
import { WeeklyPlanPage } from './pages/WeeklyPlanPage';
import { RoutinePage } from './pages/RoutinePage';
import { DiaryPage } from './pages/DiaryPage';
import { YearGoalsPage } from './pages/YearGoalsPage';
import { MonthlyReflectionPage } from './pages/MonthlyReflectionPage';
import { BucketListPage } from './pages/BucketListPage';
import { LifeSummaryPage } from './pages/LifeSummaryPage';
import { ShoppingListPage } from './pages/ShoppingListPage';
import { MonthlyCalculatorPage } from './pages/MonthlyCalculatorPage';
import { SettingsPage } from './pages/SettingsPage';

const AppRouter: React.FC = () => {
  const { route, loading } = useApp();

  if (loading) {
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
    switch (route.section) {
      case 'home':
        return <HomePage />;
      case 'hobby':
        return <HobbyPage hobbyId={route.hobbyId} />;
      case 'weekly':
        return <WeeklyPlanPage initialTab={route.tab} />;
      case 'habits':
        return <RoutinePage />;
      case 'diary':
        return <DiaryPage initialDate={route.date} />;
      case 'goals':
        return <YearGoalsPage />;
      case 'reflection':
        return <MonthlyReflectionPage initialMonthKey={route.monthKey} />;
      case 'bucket':
        return <BucketListPage />;
      case 'life-summary':
        return <LifeSummaryPage />;
      case 'shopping':
        return <ShoppingListPage />;
      case 'calculator':
        return <MonthlyCalculatorPage />;
      case 'settings':
        return <SettingsPage />;
    }
  };

  return (
    <Layout>
      {renderPage()}
      <QuickSearchModal />
      <GlobalOverlays />
    </Layout>
  );
};

export const App: React.FC = () => {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
};

export default App;
