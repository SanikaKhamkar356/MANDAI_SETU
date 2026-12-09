import { Loader2, ShieldAlert } from 'lucide-react';
import { AppShell } from './components/layout/AppShell';
import { BrandMark } from './components/ui/BrandMark';
import { ToastStack } from './components/ui/StateFeedback';
import { AppProvider, useApp } from './context/AppContext';
import { AdminDashboard } from './screens/AdminDashboard';
import { AiAdvisorScreen } from './screens/AiAdvisorScreen';
import { AuthScreen } from './screens/AuthScreen';
import { BuyerDashboard } from './screens/BuyerDashboard';
import { CollectiveSellingScreen } from './screens/CollectiveSellingScreen';
import { FarmerDashboard } from './screens/FarmerDashboard';
import { FpoDashboard } from './screens/FpoDashboard';
import { LandingPage } from './screens/LandingPage';
import { MandiIntelligenceScreen } from './screens/MandiIntelligenceScreen';
import { MarketplaceScreen } from './screens/MarketplaceScreen';
import { NotificationsScreen } from './screens/NotificationsScreen';
import { OrdersScreen } from './screens/OrdersScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SmartMandiFinderScreen } from './screens/SmartMandiFinderScreen';

function AppRouter() {
  const {
    screen,
    isAuthenticated,
    authInitializing,
    role,
    navigate,
    logout,
    advisorInitialPrompt,
    clearAdvisorInitialPrompt,
  } = useApp();

  if (screen === 'landing') {
    return (
      <>
        <LandingPage />
        <ToastStack />
      </>
    );
  }

  if (authInitializing) {
    return (
      <div className="min-h-screen bg-[#F7F5EF] flex flex-col items-center justify-center p-6 gap-4">
        <BrandMark size="lg" />
        <div className="inline-flex items-center gap-2 text-xs font-bold text-[#0B3B24]">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
          <span>Restoring secure session...</span>
        </div>
      </div>
    );
  }

  // Protected Route Gate: redirect unauthenticated visitors to AuthScreen
  if (screen === 'auth' || !isAuthenticated) {
    return (
      <>
        <AuthScreen />
        <ToastStack />
      </>
    );
  }

  // Strict Role-Based Access Guard for role-specific dashboards
  const isRoleDashboard =
    screen === 'farmer' || screen === 'buyer' || screen === 'fpo' || screen === 'admin';
  const roleDenied = isRoleDashboard && screen !== role;

  return (
    <>
      <AppShell>
        {roleDenied ? (
          <div className="max-w-lg mx-auto my-8 rounded-2xl bg-white border border-rose-200 p-6 text-center space-y-3 shadow-sm">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-rose-50 text-rose-700 flex items-center justify-center">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h1 className="text-lg font-extrabold text-[#11241A]">Role Access Restricted</h1>
            <p className="text-xs sm:text-sm text-[#4A6355]">
              You are signed in as <strong>{role.toUpperCase()}</strong> and do not have
              permission to view the <strong>{screen.toUpperCase()}</strong> workspace.
            </p>
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => navigate(role)}
                className="min-h-[42px] px-4 rounded-xl bg-[#0B3B24] text-white text-xs font-bold cursor-pointer"
              >
                Go to My {role.toUpperCase()} Dashboard
              </button>
              <button
                type="button"
                onClick={logout}
                className="min-h-[42px] px-4 rounded-xl border border-[#CFC9B8] bg-white text-xs font-bold text-[#11241A] cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <>
            {screen === 'farmer' && <FarmerDashboard />}
            {screen === 'mandi' && <MandiIntelligenceScreen />}
            {screen === 'finder' && <SmartMandiFinderScreen />}
            {screen === 'collective' && <CollectiveSellingScreen />}
            {screen === 'marketplace' && <MarketplaceScreen />}
            {screen === 'orders' && <OrdersScreen />}
            {screen === 'advisor' && (
              <AiAdvisorScreen
                initialPrompt={advisorInitialPrompt}
                onConsumeInitialPrompt={clearAdvisorInitialPrompt}
              />
            )}
            {screen === 'buyer' && <BuyerDashboard />}
            {screen === 'fpo' && <FpoDashboard />}
            {screen === 'admin' && <AdminDashboard />}
            {screen === 'profile' && <ProfileScreen />}
            {screen === 'notifications' && <NotificationsScreen />}
            {screen === 'settings' && <SettingsScreen />}
          </>
        )}
      </AppShell>
      <ToastStack />
    </>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}
