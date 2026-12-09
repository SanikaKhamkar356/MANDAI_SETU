import React, { useEffect, useState } from 'react';
import {
  Bell,
  Calculator,
  ClipboardList,
  Home,
  Layers,
  LogOut,
  Menu,
  Mic,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sprout,
  TrendingUp,
  User,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { AppScreen, UserRole } from '../../types/mandisetu';
import { BrandMark } from '../ui/BrandMark';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';
import { Badge } from '../ui/Primitives';

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    t,
    screen,
    navigate,
    setLanguage,
    role,
    profile,
    unreadCount,
    logout,
  } = useApp();

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const roleHomeMap: Record<UserRole, { label: string; icon: React.ReactNode }> = {
    farmer: { label: t.nav.farmer, icon: <Sprout className="h-4 w-4" /> },
    buyer: { label: t.nav.buyer, icon: <ShoppingBag className="h-4 w-4" /> },
    fpo: { label: t.nav.fpo, icon: <Layers className="h-4 w-4" /> },
    admin: { label: t.nav.admin, icon: <ShieldCheck className="h-4 w-4" /> },
  };

  // Role-restricted navigation: localized across EN / HI / MR
  const navItems: { id: AppScreen; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: role, label: roleHomeMap[role].label, icon: roleHomeMap[role].icon },
    { id: 'mandi', label: t.nav.mandi, icon: <TrendingUp className="h-4 w-4" /> },
    { id: 'finder', label: t.nav.finder, icon: <Calculator className="h-4 w-4" /> },
    { id: 'collective', label: t.nav.collective, icon: <Users className="h-4 w-4" /> },
    { id: 'marketplace', label: t.nav.marketplace, icon: <ShoppingBag className="h-4 w-4" /> },
    { id: 'orders', label: t.nav.orders, icon: <ClipboardList className="h-4 w-4" /> },
    { id: 'advisor', label: t.nav.advisor, icon: <Sparkles className="h-4 w-4" /> },
    {
      id: 'notifications',
      label: t.nav.notifications,
      icon: <Bell className="h-4 w-4" />,
      badge: unreadCount,
    },
    { id: 'profile', label: t.nav.profile, icon: <User className="h-4 w-4" /> },
    { id: 'settings', label: t.nav.settings, icon: <Settings className="h-4 w-4" /> },
  ];

  // Mobile fixed bottom bar: 5 concise localized tabs
  const mobileBottomTabs: { id: AppScreen; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: role, label: roleHomeMap[role].label, icon: roleHomeMap[role].icon },
    { id: 'mandi', label: t.nav.mandiShort, icon: <TrendingUp className="h-4 w-4" /> },
    { id: 'orders', label: t.nav.ordersShort, icon: <ClipboardList className="h-4 w-4" /> },
    { id: 'collective', label: t.nav.groupsShort, icon: <Users className="h-4 w-4" /> },
    { id: 'advisor', label: t.nav.aiShort, icon: <Sparkles className="h-4 w-4" /> },
  ];

  const handleMarathiVoiceShortcut = () => {
    setLanguage('mr');
    navigate('advisor');
    setMobileDrawerOpen(false);
  };

  const handleNavClick = (target: AppScreen) => {
    navigate(target);
    setMobileDrawerOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F7F5EF] text-[#11241A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-68 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0B3B24] text-white border-r border-emerald-900/60 z-30">
        <div className="p-5 border-b border-white/10 space-y-3">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="text-left cursor-pointer w-full"
          >
            <BrandMark light size="md" showSubtext subtext={t.roles[role]} />
          </button>

          <div className="rounded-xl bg-white/10 px-3 py-2 flex items-center justify-between text-[11px]">
            <span className="font-bold text-emerald-100">Role Access</span>
            <span className="px-2 py-0.5 rounded-md bg-emerald-500 text-[#052012] font-extrabold uppercase">
              {role}
            </span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary Sidebar">
          {navItems.map((item) => {
            const active = screen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full min-h-[42px] px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between transition-colors cursor-pointer ${
                  active
                    ? 'bg-white text-[#0B3B24] shadow-xs'
                    : 'text-emerald-50/90 hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold tabular-nums ${
                      active ? 'bg-emerald-600 text-white' : 'bg-emerald-400 text-[#052012]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <LanguageSwitcher darkSurface compact />

          <div className="rounded-xl bg-white/10 p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-extrabold truncate">{profile.name}</div>
              <div className="text-[11px] text-emerald-200/80 truncate">{t.roles[role]}</div>
            </div>
            <button
              type="button"
              onClick={logout}
              title="Sign Out"
              aria-label="Sign Out"
              className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-emerald-100 cursor-pointer shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-68 flex flex-col min-w-0">
        {/* Mobile Top App Bar */}
        <header className="lg:hidden sticky top-0 z-30 bg-[#0B3B24] text-white border-b border-emerald-900/50 pt-safe">
          <div className="px-2.5 sm:px-3.5 h-14 flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open navigation menu"
                className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
              >
                <Menu className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('landing')}
                className="text-left min-w-0 cursor-pointer shrink"
              >
                <BrandMark light size="sm" />
              </button>
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleMarathiVoiceShortcut}
                title="मराठीत बोला (Marathi Voice Assistance)"
                aria-label="मराठीत बोला — Marathi Voice Assistance"
                className="h-8 w-8 sm:w-auto sm:px-2.5 rounded-xl bg-amber-400 text-[#0B3B24] text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0"
              >
                <Mic className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">मराठी</span>
              </button>
              <LanguageSwitcher darkSurface compact />
              <button
                type="button"
                onClick={() => navigate('notifications')}
                aria-label="Notifications"
                className="relative h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-amber-400 text-[#0B3B24] text-[10px] font-extrabold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Desktop Subheader */}
        <header className="hidden lg:flex items-center justify-between px-8 h-16 bg-white/80 backdrop-blur-sm border-b border-[#E3DEC9] sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <Badge tone="forest">{t.roles[role]}</Badge>
            <span className="text-xs font-semibold text-[#4A6355]">
              {profile.village}, {profile.district} · {profile.fpoName}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleMarathiVoiceShortcut}
              className="min-h-[38px] px-3 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-xs font-extrabold text-[#0B3B24] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Mic className="h-3.5 w-3.5 text-amber-800" />
              <span>मराठी आवाज</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="min-h-[38px] px-3 rounded-xl border border-[#D7D1C0] bg-white text-xs font-bold text-[#0B3B24] hover:bg-emerald-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Home className="h-3.5 w-3.5" />
              <span>{t.nav.home}</span>
            </button>
            <button
              type="button"
              onClick={logout}
              className="min-h-[38px] px-3.5 rounded-xl bg-[#0B3B24] text-white text-xs font-bold hover:bg-[#14532D] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{t.common.signOut}</span>
            </button>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          {!isOnline && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950 flex items-center gap-2.5"
            >
              <WifiOff className="h-4 w-4 text-amber-700 shrink-0" />
              <span>
                You are offline. Live AGMARKNET mandi rates, AI Market Advisor, and Firestore updates are unavailable or may be stale until your internet reconnects.
              </span>
            </div>
          )}
          {children}
        </main>

        {/* Fixed Mobile Bottom Navigation */}
        <nav
          aria-label="Mobile Bottom Navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#DED8C8] shadow-[0_-4px_18px_rgba(11,59,36,0.08)] pb-safe"
        >
          <div className="grid grid-cols-5 gap-0.5 px-1.5 pt-1.5">
            {mobileBottomTabs.map((tab) => {
              const active = screen === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleNavClick(tab.id)}
                  className={`relative min-h-[48px] py-1 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                    active ? 'text-[#0B3B24] bg-emerald-50' : 'text-[#5A7264] hover:text-[#0B3B24]'
                  }`}
                >
                  <div className="relative">
                    {tab.icon}
                    {tab.badge !== undefined && tab.badge > 0 && (
                      <span className="absolute -top-1.5 -right-2 h-4 min-w-[16px] px-1 rounded-full bg-amber-500 text-white text-[9px] font-extrabold flex items-center justify-center">
                        {tab.badge}
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-bold leading-tight truncate max-w-full">
                    {tab.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#051B10]/60 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#0B3B24] text-white h-full flex flex-col p-4 z-10 animate-fade-up">
            <div className="flex items-center justify-between pb-4 border-b border-white/15">
              <BrandMark light size="sm" />
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="py-3 border-b border-white/10">
              <div className="text-xs font-extrabold">{profile.name}</div>
              <div className="text-[11px] text-emerald-200/85 mt-0.5">
                Signed in as {t.roles[role]}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-1">
              <button
                type="button"
                onClick={() => handleNavClick('landing')}
                className="w-full min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center gap-2.5 text-emerald-50 hover:bg-white/10 cursor-pointer"
              >
                <Home className="h-4 w-4" />
                <span>{t.nav.home}</span>
              </button>
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full min-h-[42px] px-3 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer ${
                    screen === item.id ? 'bg-white text-[#0B3B24]' : 'text-emerald-50 hover:bg-white/10'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileDrawerOpen(false);
                logout();
              }}
              className="w-full min-h-[44px] rounded-xl bg-emerald-500 text-[#052012] text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
