import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  DEFAULT_SETTINGS,
  DEMO_PROFILES,
  INITIAL_ADMIN_VERIFICATIONS,
  INITIAL_BUYER_LOTS,
  INITIAL_BUYER_ORDERS,
  INITIAL_FARMER_CROPS,
  INITIAL_FPO_CONTRIBUTIONS,
  INITIAL_FPO_POOLS,
  INITIAL_MARKET_PRICES,
  INITIAL_NOTIFICATIONS,
  INITIAL_SELLING_ACTIVITIES,
} from '../data/demoData';
import { translations, type TranslationDict } from '../i18n/translations';
import { getFirebaseServices, isFirebaseConfigured } from '../lib/firebase';
import {
  fetchUserProfile,
  mapFirebaseError,
  saveUserProfilePatch,
  signOutAccount,
} from '../services/authService';
import type {
  AdminVerificationItem,
  AppNotification,
  AppScreen,
  AppSettings,
  AuthMode,
  BuyerOrder,
  CollectiveLot,
  FarmerCrop,
  FpoContribution,
  FpoPool,
  Language,
  MarketPriceItem,
  SellingActivity,
  ToastMessage,
  UserProfile,
  UserRole,
} from '../types/mandisetu';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface AppContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: TranslationDict;
  screen: AppScreen;
  navigate: (screen: AppScreen) => void;
  openRoleAuth: (roleTab: UserRole, mode?: AuthMode) => void;
  authMode: AuthMode;
  setAuthMode: (mode: AuthMode) => void;
  authRoleTab: UserRole;
  setAuthRoleTab: (roleTab: UserRole) => void;
  isAuthenticated: boolean;
  authInitializing: boolean;
  firebaseReady: boolean;
  role: UserRole;
  completeAuthSession: (userProfile: UserProfile) => void;
  logout: () => Promise<void>;
  profile: UserProfile;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  // Interactive demo data state
  marketPrices: MarketPriceItem[];
  toggleWatchMandi: (id: string) => void;
  farmerCrops: FarmerCrop[];
  addFarmerCrop: (crop: Omit<FarmerCrop, 'id'>) => void;
  sellingActivities: SellingActivity[];
  joinFpoPoolAction: (cropNameEn: string, qtyQtl: number, poolTitle: string, pricePerQtl: number) => void;
  bookTransportAction: (mandiName: string, qtyQtl: number) => void;
  buyerLots: CollectiveLot[];
  placeBuyerBid: (lotId: string, bidPrice: number) => void;
  buyerOrders: BuyerOrder[];
  fpoPools: FpoPool[];
  createFpoPool: (title: string, cropEn: string, targetQtl: number, targetPrice: number) => void;
  fpoContributions: FpoContribution[];
  verifyFpoContribution: (id: string) => void;
  adminVerifications: AdminVerificationItem[];
  updateVerificationStatus: (id: string, status: AdminVerificationItem['status']) => void;
  notifications: AppNotification[];
  unreadCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  // UI states (skeleton, error, toasts, PWA install)
  simulateLoading: boolean;
  triggerSkeletonDemo: () => void;
  simulateError: boolean;
  setSimulateError: (val: boolean) => void;
  resetAllDemoData: () => void;
  toasts: ToastMessage[];
  pushToast: (title: string, description?: string, variant?: ToastMessage['variant']) => void;
  dismissToast: (id: string) => void;
  canInstallPwa: boolean;
  installPwa: () => Promise<void>;
  advisorInitialPrompt: string | null;
  openAiAdvisor: (prompt?: string) => void;
  clearAdvisorInitialPrompt: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const CROP_TRANSLATIONS: Record<string, Record<Language, string>> = {
  'Red Onion': { en: 'Red Onion', hi: 'लाल प्याज़', mr: 'लाल कांदा' },
  Soybean: { en: 'Soybean', hi: 'सोयाबीन', mr: 'सोयाबीन' },
  'Tur Dal': { en: 'Tur Dal', hi: 'तुअर दाल', mr: 'तूर डाळ' },
  'Sharbati Wheat': { en: 'Sharbati Wheat', hi: 'शरबती गेहूं', mr: 'शरबती गहू' },
  Cotton: { en: 'Cotton', hi: 'कपास', mr: 'कापूस' },
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = window.localStorage.getItem('mandisetu_lang');
      if (saved === 'en' || saved === 'hi' || saved === 'mr') return saved;
    } catch {
      // ignore storage failure
    }
    return 'en';
  });
  const [screen, setScreen] = useState<AppScreen>('landing');
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [authRoleTab, setAuthRoleTab] = useState<UserRole>('farmer');
  const [authenticatedProfile, setAuthenticatedProfile] = useState<UserProfile | null>(null);
  const [authInitializing, setAuthInitializing] = useState<boolean>(isFirebaseConfigured);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const role: UserRole = authenticatedProfile?.role ?? 'farmer';
  const isAuthenticated = Boolean(authenticatedProfile);
  const profile: UserProfile = authenticatedProfile ?? DEMO_PROFILES.farmer;

  const [marketPrices, setMarketPrices] = useState<MarketPriceItem[]>(INITIAL_MARKET_PRICES);
  const [farmerCrops, setFarmerCrops] = useState<FarmerCrop[]>(INITIAL_FARMER_CROPS);
  const [sellingActivities, setSellingActivities] = useState<SellingActivity[]>(INITIAL_SELLING_ACTIVITIES);
  const [buyerLots, setBuyerLots] = useState<CollectiveLot[]>(INITIAL_BUYER_LOTS);
  const [buyerOrders, setBuyerOrders] = useState<BuyerOrder[]>(INITIAL_BUYER_ORDERS);
  const [fpoPools, setFpoPools] = useState<FpoPool[]>(INITIAL_FPO_POOLS);
  const [fpoContributions, setFpoContributions] = useState<FpoContribution[]>(INITIAL_FPO_CONTRIBUTIONS);
  const [adminVerifications, setAdminVerifications] = useState<AdminVerificationItem[]>(
    INITIAL_ADMIN_VERIFICATIONS
  );
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);

  const [simulateLoading, setSimulateLoading] = useState(false);
  const [simulateError, setSimulateError] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [advisorInitialPrompt, setAdvisorInitialPrompt] = useState<string | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('sunlight-mode', settings.sunlightContrast);
  }, [settings.sunlightContrast]);

  useEffect(() => {
    document.documentElement.lang = language === 'en' ? 'en-IN' : language;
  }, [language]);

  // Persistent Firebase Auth Session Listener
  useEffect(() => {
    const services = getFirebaseServices();
    if (!services) {
      setAuthInitializing(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(services.auth, async (fbUser) => {
      if (!fbUser) {
        setAuthenticatedProfile(null);
        setAuthInitializing(false);
        return;
      }

      try {
        const userProfile = await fetchUserProfile(fbUser.uid);
        if (userProfile) {
          setAuthenticatedProfile(userProfile);
          if (userProfile.preferredLanguage) {
            setLanguageState(userProfile.preferredLanguage);
          }
          setScreen((current) => (current === 'auth' ? userProfile.role : current));
        } else {
          // Wait briefly in case registration write is completing, or leave null until completeAuthSession
          setAuthenticatedProfile((prev) => (prev?.uid === fbUser.uid ? prev : null));
        }
      } catch {
        // Keep current state safely on transient read issues
      } finally {
        setAuthInitializing(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const pushToast = useCallback(
    (title: string, description?: string, variant: ToastMessage['variant'] = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, description, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const setLanguage = useCallback(
    (lang: Language) => {
      setLanguageState(lang);
      try {
        window.localStorage.setItem('mandisetu_lang', lang);
      } catch {
        // ignore storage error
      }
      if (authenticatedProfile?.uid) {
        setAuthenticatedProfile((prev) => (prev ? { ...prev, preferredLanguage: lang } : prev));
        saveUserProfilePatch(authenticatedProfile.uid, { preferredLanguage: lang }).catch(
          () => undefined
        );
      }
      const label = lang === 'en' ? 'English' : lang === 'hi' ? 'हिन्दी' : 'मराठी';
      const savedTitle =
        lang === 'mr'
          ? `भाषा जतन केली: ${label}`
          : lang === 'hi'
            ? `भाषा सहेजी गई: ${label}`
            : `Language saved: ${label}`;
      pushToast(savedTitle, undefined, 'info');
    },
    [authenticatedProfile?.uid, pushToast]
  );

  const openRoleAuth = useCallback((roleTab: UserRole, mode: AuthMode = 'login') => {
    setAuthRoleTab(roleTab);
    setAuthMode(roleTab === 'admin' ? 'login' : mode);
    setScreen('auth');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigate = useCallback(
    (next: AppScreen) => {
      const isProtected = next !== 'landing' && next !== 'auth';
      if (isProtected && !authenticatedProfile) {
        if (next === 'farmer' || next === 'buyer' || next === 'fpo' || next === 'admin') {
          setAuthRoleTab(next);
          setAuthMode(next === 'admin' ? 'login' : 'login');
        }
        setScreen('auth');
        pushToast('Sign in required', 'Please sign in to access your MANDISETU workspace.', 'info');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setScreen(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [authenticatedProfile, pushToast]
  );

  const completeAuthSession = useCallback((userProfile: UserProfile) => {
    setAuthenticatedProfile(userProfile);
    if (userProfile.preferredLanguage) {
      setLanguageState(userProfile.preferredLanguage);
    }
    setScreen(userProfile.role);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const logout = useCallback(async () => {
    await signOutAccount();
    setAuthenticatedProfile(null);
    setScreen('landing');
    pushToast('Signed out', 'Your session has been securely ended.', 'info');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [pushToast]);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      if (!authenticatedProfile?.uid) {
        pushToast('Not signed in', 'Sign in first to update your profile.', 'warning');
        return;
      }
      try {
        await saveUserProfilePatch(authenticatedProfile.uid, patch);
        setAuthenticatedProfile((prev) => (prev ? { ...prev, ...patch } : prev));
        pushToast('Profile saved', 'Your Firestore profile has been updated.');
      } catch (err) {
        pushToast('Profile update failed', mapFirebaseError(err), 'warning');
      }
    },
    [authenticatedProfile?.uid, pushToast]
  );

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => ({ ...prev, ...patch }));
      pushToast('Settings updated', undefined, 'info');
    },
    [pushToast]
  );

  const toggleWatchMandi = useCallback(
    (id: string) => {
      setMarketPrices((prev) =>
        prev.map((m) => (m.id === id ? { ...m, watched: !m.watched } : m))
      );
      pushToast('Price Watch Updated', 'You will receive alerts when target rates hit.', 'info');
    },
    [pushToast]
  );

  const addFarmerCrop = useCallback(
    (crop: Omit<FarmerCrop, 'id'>) => {
      const id = `fc-${Date.now()}`;
      setFarmerCrops((prev) => [{ ...crop, id }, ...prev]);
      pushToast('Crop Added (Demo)', `${crop.name.en} · ${crop.estimatedQtl} Qtl added to overview.`);
    },
    [pushToast]
  );

  const joinFpoPoolAction = useCallback(
    (cropNameEn: string, qtyQtl: number, poolTitle: string, pricePerQtl: number) => {
      const cropTranslated = CROP_TRANSLATIONS[cropNameEn] ?? {
        en: cropNameEn,
        hi: cropNameEn,
        mr: cropNameEn,
      };
      const newActivity: SellingActivity = {
        id: `sa-${Date.now()}`,
        lotCode: `POOL-${Math.floor(100 + Math.random() * 899)}`,
        cropName: cropTranslated,
        quantityQtl: qtyQtl,
        channel: 'fpo_pool',
        poolOrBuyerName: poolTitle,
        pricePerQtl,
        totalValue: qtyQtl * pricePerQtl,
        status: 'in_pool',
        dateLabel: 'Just now (Demo)',
      };
      setSellingActivities((prev) => [newActivity, ...prev]);
      setNotifications((prev) => [
        {
          id: `n-${Date.now()}`,
          category: 'pool',
          title: {
            en: `Joined ${poolTitle}`,
            hi: `${poolTitle} में शामिल हुए`,
            mr: `${poolTitle} मध्ये सामील झालात`,
          },
          body: {
            en: `${qtyQtl} Qtl of ${cropNameEn} committed at target ₹${pricePerQtl.toLocaleString('en-IN')}/Qtl.`,
            hi: `${cropNameEn} के ${qtyQtl} क्विंटल ₹${pricePerQtl.toLocaleString('en-IN')}/क्विंटल पर दर्ज।`,
            mr: `${cropNameEn} चे ${qtyQtl} क्विंटल ₹${pricePerQtl.toLocaleString('en-IN')}/क्विंटल दराने नोंदवले.`,
          },
          timeAgo: 'Just now',
          read: false,
          targetScreen: 'farmer',
        },
        ...prev,
      ]);
      pushToast(
        'Lot Added to FPO Pool',
        `${qtyQtl} Qtl ${cropNameEn} committed to ${poolTitle}.`
      );
    },
    [pushToast]
  );

  const bookTransportAction = useCallback(
    (mandiName: string, qtyQtl: number) => {
      pushToast(
        'Transport Slot Requested (Demo)',
        `Shared Krishi-Van booked for ${qtyQtl} Qtl → ${mandiName}.`
      );
    },
    [pushToast]
  );

  const placeBuyerBid = useCallback(
    (lotId: string, bidPrice: number) => {
      setBuyerLots((prev) =>
        prev.map((lot) =>
          lot.id === lotId ? { ...lot, status: 'bid_placed', myBidPrice: bidPrice } : lot
        )
      );
      const target = buyerLots.find((l) => l.id === lotId);
      if (target) {
        setBuyerOrders((prev) => [
          {
            id: `bo-${Date.now()}`,
            orderCode: `ORD-${Math.floor(8900 + Math.random() * 999)}`,
            fpoName: target.fpoName,
            cropName: target.cropName,
            quantityQtl: target.quantityQtl,
            agreedPricePerQtl: bidPrice,
            totalAmount: target.quantityQtl * bidPrice,
            status: 'escrow_funded',
            etaLabel: 'Awaiting FPO Confirmation',
          },
          ...prev,
        ]);
      }
      pushToast('Escrow Bid Submitted (Demo)', `Bid of ₹${bidPrice.toLocaleString('en-IN')}/Qtl sent to FPO.`);
    },
    [buyerLots, pushToast]
  );

  const createFpoPool = useCallback(
    (title: string, cropEn: string, targetQtl: number, targetPrice: number) => {
      const cropTranslated = CROP_TRANSLATIONS[cropEn] ?? { en: cropEn, hi: cropEn, mr: cropEn };
      const newPool: FpoPool = {
        id: `fp-${Date.now()}`,
        code: `POOL-${Math.floor(50 + Math.random() * 49)}`,
        title,
        cropName: cropTranslated,
        targetQtl,
        collectedQtl: 45,
        memberCount: 4,
        targetPricePerQtl: targetPrice,
        mandiPricePerQtl: Math.round(targetPrice * 0.86),
        closingInDays: 4,
        status: 'collecting',
      };
      setFpoPools((prev) => [newPool, ...prev]);
      pushToast('Collective Pool Launched (Demo)', `${title} · Target ${targetQtl} Qtl`);
    },
    [pushToast]
  );

  const verifyFpoContribution = useCallback(
    (id: string) => {
      setFpoContributions((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status: 'verified' } : c))
      );
      pushToast('Farmer Lot Grade Verified', 'Added to collective export pool.');
    },
    [pushToast]
  );

  const updateVerificationStatus = useCallback(
    (id: string, status: AdminVerificationItem['status']) => {
      setAdminVerifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status } : item))
      );
      const label = status === 'approved' ? 'KYC Approved' : 'More Documents Requested';
      pushToast(label, 'Entity notified in demo ledger.', status === 'approved' ? 'success' : 'warning');
    },
    [pushToast]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    pushToast('All alerts marked read', undefined, 'info');
  }, [pushToast]);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  const triggerSkeletonDemo = useCallback(() => {
    setSimulateError(false);
    setSimulateLoading(true);
    window.setTimeout(() => {
      setSimulateLoading(false);
    }, 1400);
  }, []);

  const resetAllDemoData = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    setMarketPrices(INITIAL_MARKET_PRICES);
    setFarmerCrops(INITIAL_FARMER_CROPS);
    setSellingActivities(INITIAL_SELLING_ACTIVITIES);
    setBuyerLots(INITIAL_BUYER_LOTS);
    setBuyerOrders(INITIAL_BUYER_ORDERS);
    setFpoPools(INITIAL_FPO_POOLS);
    setFpoContributions(INITIAL_FPO_CONTRIBUTIONS);
    setAdminVerifications(INITIAL_ADMIN_VERIFICATIONS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setSimulateError(false);
    setSimulateLoading(false);
    pushToast('Demo Market Data Restored', 'Sample prices, pools, and alerts reset.');
  }, [pushToast]);

  const installPwa = useCallback(async () => {
    if (deferredInstallPrompt) {
      await deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      setDeferredInstallPrompt(null);
      return;
    }
    pushToast(
      'PWA Ready on Mobile & Desktop',
      'Use your browser "Add to Home Screen / Install App" menu to install MANDISETU.',
      'info'
    );
  }, [deferredInstallPrompt, pushToast]);

  const openAiAdvisor = useCallback((prompt?: string) => {
    if (prompt) setAdvisorInitialPrompt(prompt);
    setScreen('advisor');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const clearAdvisorInitialPrompt = useCallback(() => {
    setAdvisorInitialPrompt(null);
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const value: AppContextValue = {
    language,
    setLanguage,
    t: translations[language],
    screen,
    navigate,
    openRoleAuth,
    authMode,
    setAuthMode,
    authRoleTab,
    setAuthRoleTab,
    isAuthenticated,
    authInitializing,
    firebaseReady: isFirebaseConfigured,
    role,
    completeAuthSession,
    logout,
    profile,
    updateProfile,
    settings,
    updateSettings,
    marketPrices,
    toggleWatchMandi,
    farmerCrops,
    addFarmerCrop,
    sellingActivities,
    joinFpoPoolAction,
    bookTransportAction,
    buyerLots,
    placeBuyerBid,
    buyerOrders,
    fpoPools,
    createFpoPool,
    fpoContributions,
    verifyFpoContribution,
    adminVerifications,
    updateVerificationStatus,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
    simulateLoading,
    triggerSkeletonDemo,
    simulateError,
    setSimulateError,
    resetAllDemoData,
    toasts,
    pushToast,
    dismissToast,
    canInstallPwa: Boolean(deferredInstallPrompt),
    installPwa,
    advisorInitialPrompt,
    openAiAdvisor,
    clearAdvisorInitialPrompt,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
