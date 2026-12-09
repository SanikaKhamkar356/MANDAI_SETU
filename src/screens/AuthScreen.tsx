import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  FileCheck2,
  Layers,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sprout,
  Upload,
  User,
} from 'lucide-react';
import { BrandMark } from '../components/ui/BrandMark';
import { LanguageSwitcher } from '../components/ui/LanguageSwitcher';
import { Badge, Card } from '../components/ui/Primitives';
import { useApp } from '../context/AppContext';
import { isUsingFirebaseEmulator } from '../lib/firebase';
import {
  isValidEmail,
  isValidIndianMobile,
  mapFirebaseError,
  registerBuyerAccount,
  registerFarmerAccount,
  registerFpoAccount,
  signInWithRole,
} from '../services/authService';
import type { Language, UserRole } from '../types/mandisetu';

const CROP_OPTIONS = ['Red Onion', 'Soybean', 'Tur Dal', 'Sharbati Wheat', 'Cotton', 'Gram (Chana)'];
const STATE_OPTIONS = ['Maharashtra', 'Madhya Pradesh', 'Punjab', 'Karnataka', 'Gujarat', 'Rajasthan'];

export function AuthScreen() {
  const {
    t,
    language,
    authMode,
    setAuthMode,
    authRoleTab,
    setAuthRoleTab,
    firebaseReady,
    navigate,
    completeAuthSession,
    pushToast,
  } = useApp();

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Shared Login fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Farmer Registration fields
  const [farmerName, setFarmerName] = useState('');
  const [farmerPhone, setFarmerPhone] = useState('');
  const [farmerEmail, setFarmerEmail] = useState('');
  const [farmerVillage, setFarmerVillage] = useState('');
  const [farmerDistrict, setFarmerDistrict] = useState('');
  const [farmerState, setFarmerState] = useState('Maharashtra');
  const [farmerPrefLang, setFarmerPrefLang] = useState<Language>(language);
  const [farmerAcreage, setFarmerAcreage] = useState('4.0');
  const [farmerCrops, setFarmerCrops] = useState<string[]>(['Red Onion', 'Soybean']);
  const [farmerPassword, setFarmerPassword] = useState('');
  const [farmerConfirmPassword, setFarmerConfirmPassword] = useState('');

  // Buyer Registration fields
  const [buyerBusinessName, setBuyerBusinessName] = useState('');
  const [buyerContactName, setBuyerContactName] = useState('');
  const [buyerEmail, setBuyerEmail] = useState('');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerDistrict, setBuyerDistrict] = useState('');
  const [buyerState, setBuyerState] = useState('Maharashtra');
  const [buyerGst, setBuyerGst] = useState('');
  const [buyerApmcLicense, setBuyerApmcLicense] = useState('');
  const [buyerDocName, setBuyerDocName] = useState('');
  const [buyerPassword, setBuyerPassword] = useState('');
  const [buyerConfirmPassword, setBuyerConfirmPassword] = useState('');

  // FPO Registration fields
  const [fpoOrgName, setFpoOrgName] = useState('');
  const [fpoRegNumber, setFpoRegNumber] = useState('');
  const [fpoRepName, setFpoRepName] = useState('');
  const [fpoEmail, setFpoEmail] = useState('');
  const [fpoPhone, setFpoPhone] = useState('');
  const [fpoVillage, setFpoVillage] = useState('');
  const [fpoDistrict, setFpoDistrict] = useState('');
  const [fpoState, setFpoState] = useState('Maharashtra');
  const [fpoMemberCount, setFpoMemberCount] = useState('120');
  const [fpoPassword, setFpoPassword] = useState('');
  const [fpoConfirmPassword, setFpoConfirmPassword] = useState('');

  const handleSelectRoleTab = (nextRole: UserRole) => {
    setAuthRoleTab(nextRole);
    setFormError('');
    if (nextRole === 'admin') {
      setAuthMode('login');
    }
  };

  const toggleCrop = (crop: string) => {
    setFarmerCrops((prev) =>
      prev.includes(crop) ? prev.filter((c) => c !== crop) : [...prev, crop]
    );
  };

  const validatePasswordPair = (pwd: string, confirm: string): string | null => {
    if (pwd.length < 8) return 'Password must be at least 8 characters long.';
    if (!/[A-Za-z]/.test(pwd) || !/\d/.test(pwd)) {
      return 'Password must include both letters and numbers.';
    }
    if (pwd !== confirm) return 'Passwords do not match.';
    return null;
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!loginIdentifier.trim()) {
      setFormError(
        authRoleTab === 'farmer'
          ? 'Enter your registered 10-digit mobile number or email.'
          : 'Enter your registered email address.'
      );
      return;
    }
    if (!loginPassword) {
      setFormError('Enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const userProfile = await signInWithRole(authRoleTab, loginIdentifier, loginPassword);
      completeAuthSession(userProfile);
      pushToast(`Signed in as ${t.roles[userProfile.role]}`, `Welcome, ${userProfile.name}`);
    } catch (err) {
      setFormError(mapFirebaseError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleFarmerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!farmerName.trim() || !farmerVillage.trim() || !farmerDistrict.trim()) {
      setFormError('Please fill in your full name, village, and district.');
      return;
    }
    if (!isValidIndianMobile(farmerPhone)) {
      setFormError('Enter a valid 10-digit Indian mobile number starting with 6–9.');
      return;
    }
    if (farmerEmail.trim() && !isValidEmail(farmerEmail)) {
      setFormError('Enter a valid email address or leave the optional email blank.');
      return;
    }
    const pwdIssue = validatePasswordPair(farmerPassword, farmerConfirmPassword);
    if (pwdIssue) {
      setFormError(pwdIssue);
      return;
    }

    setSubmitting(true);
    try {
      const profile = await registerFarmerAccount({
        name: farmerName,
        phone: farmerPhone,
        email: farmerEmail.trim() || undefined,
        village: farmerVillage,
        district: farmerDistrict,
        state: farmerState,
        preferredLanguage: farmerPrefLang,
        acreage: Number(farmerAcreage) || 2,
        primaryCrops: farmerCrops,
        password: farmerPassword,
      });
      completeAuthSession(profile);
      pushToast('Farmer Account Created', `Namaste ${profile.name}!`);
    } catch (err) {
      setFormError(mapFirebaseError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleBuyerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!buyerBusinessName.trim() || !buyerContactName.trim() || !buyerDistrict.trim()) {
      setFormError('Enter business name, contact person, and city/district.');
      return;
    }
    if (!isValidEmail(buyerEmail)) {
      setFormError('Enter a valid business email address.');
      return;
    }
    if (!isValidIndianMobile(buyerPhone)) {
      setFormError('Enter a valid 10-digit contact mobile number.');
      return;
    }
    if (buyerGst.trim().length < 10 || !buyerApmcLicense.trim()) {
      setFormError('Provide a valid GSTIN and APMC Trader License number for verification.');
      return;
    }
    const pwdIssue = validatePasswordPair(buyerPassword, buyerConfirmPassword);
    if (pwdIssue) {
      setFormError(pwdIssue);
      return;
    }

    setSubmitting(true);
    try {
      const profile = await registerBuyerAccount({
        businessName: buyerBusinessName,
        contactName: buyerContactName,
        email: buyerEmail,
        phone: buyerPhone,
        district: buyerDistrict,
        state: buyerState,
        gstNumber: buyerGst,
        apmcLicenseNumber: buyerApmcLicense,
        verificationDocName: buyerDocName || 'Buyer_KYC_Document.pdf',
        preferredLanguage: language,
        password: buyerPassword,
      });
      completeAuthSession(profile);
      pushToast('Buyer Account Registered', 'KYC status is pending admin review.');
    } catch (err) {
      setFormError(mapFirebaseError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleFpoRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (
      !fpoOrgName.trim() ||
      !fpoRegNumber.trim() ||
      !fpoRepName.trim() ||
      !fpoVillage.trim() ||
      !fpoDistrict.trim()
    ) {
      setFormError('Please complete organization name, registration ID, representative, and location.');
      return;
    }
    if (!isValidEmail(fpoEmail)) {
      setFormError('Enter a valid official FPO email address.');
      return;
    }
    if (!isValidIndianMobile(fpoPhone)) {
      setFormError('Enter a valid 10-digit representative mobile number.');
      return;
    }
    const pwdIssue = validatePasswordPair(fpoPassword, fpoConfirmPassword);
    if (pwdIssue) {
      setFormError(pwdIssue);
      return;
    }

    setSubmitting(true);
    try {
      const profile = await registerFpoAccount({
        organizationName: fpoOrgName,
        fpoRegistrationNumber: fpoRegNumber,
        representativeName: fpoRepName,
        email: fpoEmail,
        phone: fpoPhone,
        village: fpoVillage,
        district: fpoDistrict,
        state: fpoState,
        memberCount: Math.max(10, Number(fpoMemberCount) || 50),
        preferredLanguage: language,
        password: fpoPassword,
      });
      completeAuthSession(profile);
      pushToast('FPO Account Registered', `${profile.organizationName} onboarded (KYC pending).`);
    } catch (err) {
      setFormError(mapFirebaseError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const roleTabs: { id: UserRole; label: string; icon: React.ReactNode }[] = [
    { id: 'farmer', label: t.roles.farmer, icon: <Sprout className="h-3.5 w-3.5" /> },
    { id: 'buyer', label: 'Buyer', icon: <ShoppingBag className="h-3.5 w-3.5" /> },
    { id: 'fpo', label: 'FPO', icon: <Layers className="h-3.5 w-3.5" /> },
    { id: 'admin', label: 'Admin', icon: <ShieldCheck className="h-3.5 w-3.5" /> },
  ];

  const isAdminTab = authRoleTab === 'admin';
  const effectiveMode = isAdminTab ? 'login' : authMode;

  return (
    <div className="min-h-screen bg-krishi-grid flex flex-col">
      <header className="px-4 sm:px-6 py-4 flex items-center justify-between max-w-5xl w-full mx-auto">
        <button
          type="button"
          onClick={() => navigate('landing')}
          className="inline-flex items-center gap-2 text-xs font-bold text-[#0B3B24] hover:underline cursor-pointer min-h-[40px]"
        >
          <ArrowLeft className="h-4 w-4" />
          <BrandMark size="sm" />
        </button>
        <LanguageSwitcher compact />
      </header>

      <main className="flex-1 flex items-center justify-center px-4 pb-10 pt-2">
        <div className="w-full max-w-lg space-y-4 animate-fade-up">
          <div className="text-center space-y-1.5">
            <Badge tone="forest">
              <Lock className="h-3 w-3 text-emerald-300" />
              FIREBASE AUTH &amp; FIRESTORE
            </Badge>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B3B24]">
              {effectiveMode === 'login'
                ? `${t.roles[authRoleTab]} Sign In`
                : `${t.roles[authRoleTab]} Registration`}
            </h1>
            <p className="text-xs sm:text-sm text-[#4A6355]">
              Role-isolated authentication backed by Firebase Auth and Firestore security rules.
            </p>
          </div>

          {!firebaseReady ? (
            <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3.5 text-xs text-amber-950 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold">Firebase Configuration Missing</p>
                <p className="mt-0.5 text-amber-900">
                  Copy <code>.env.example</code> to <code>.env.local</code> with your Firebase Web
                  SDK keys (or set <code>VITE_USE_FIREBASE_EMULATOR=true</code> for local emulators).
                </p>
              </div>
            </div>
          ) : isUsingFirebaseEmulator ? (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-950 flex items-center justify-between gap-2">
              <span className="font-bold">
                Connected to Local Firebase Auth &amp; Firestore Emulators
              </span>
              <Badge tone="emerald">EMULATOR ACTIVE</Badge>
            </div>
          ) : null}

          <Card padding="p-4 sm:p-6" className="space-y-4">
            {/* Role Selector */}
            <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#EFECE4]" role="tablist">
              {roleTabs.map((tab) => {
                const active = authRoleTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectRoleTab(tab.id)}
                    className={`min-h-[38px] px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                      active
                        ? 'bg-[#0B3B24] text-white shadow-xs'
                        : 'text-[#354E40] hover:bg-white/70'
                    }`}
                  >
                    {tab.icon}
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Sign In vs Register Switch (Disabled for Admin!) */}
            {!isAdminTab ? (
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F5F2EA] border border-[#E3DEC9]">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setFormError('');
                  }}
                  className={`min-h-[38px] rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    effectiveMode === 'login'
                      ? 'bg-white text-[#0B3B24] shadow-xs border border-[#D8D2C2]'
                      : 'text-[#4A6355] hover:text-[#0B3B24]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setFormError('');
                  }}
                  className={`min-h-[38px] rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    effectiveMode === 'register'
                      ? 'bg-white text-[#0B3B24] shadow-xs border border-[#D8D2C2]'
                      : 'text-[#4A6355] hover:text-[#0B3B24]'
                  }`}
                >
                  Create {authRoleTab.toUpperCase()} Account
                </button>
              </div>
            ) : (
              <div className="rounded-xl bg-[#0B3B24]/5 border border-[#0B3B24]/20 p-3 text-xs text-[#0B3B24] flex items-start gap-2.5">
                <ShieldAlert className="h-4 w-4 text-[#0B3B24] shrink-0 mt-0.5" />
                <div>
                  <span className="font-extrabold">Restricted Admin Portal:</span> Public admin
                  registration is disabled. Admin accounts must be provisioned out-of-band via{' '}
                  <code>scripts/provision-admin.mjs</code>.
                </div>
              </div>
            )}

            {formError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-semibold text-rose-800"
              >
                {formError}
              </div>
            )}

            {/* LOGIN FORM (Role-specific labels & validation) */}
            {effectiveMode === 'login' && (
              <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#11241A] mb-1">
                    {authRoleTab === 'farmer'
                      ? 'Mobile Number (+91) or Email'
                      : authRoleTab === 'buyer'
                        ? 'Business Email Address'
                        : authRoleTab === 'fpo'
                          ? 'Official FPO Email'
                          : 'Provisioned Admin Email'}
                  </label>
                  <div className="relative">
                    {authRoleTab === 'farmer' ? (
                      <Phone className="h-4 w-4 text-[#5A7264] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    ) : (
                      <Mail className="h-4 w-4 text-[#5A7264] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    )}
                    <input
                      type={authRoleTab === 'farmer' ? 'text' : 'email'}
                      required
                      value={loginIdentifier}
                      onChange={(e) => setLoginIdentifier(e.target.value)}
                      placeholder={
                        authRoleTab === 'farmer'
                          ? '9823451042 or farmer@example.com'
                          : authRoleTab === 'buyer'
                            ? 'procurement@company.in'
                            : authRoleTab === 'fpo'
                              ? 'coordinator@fpo.org'
                              : 'admin@mandisetu.in'
                      }
                      className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-sm font-semibold text-[#11241A] focus:outline-none focus:border-[#0B3B24]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#11241A] mb-1">Password</label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-[#5A7264] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full min-h-[44px] pl-10 pr-11 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-sm font-semibold text-[#11241A] focus:outline-none focus:border-[#0B3B24]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5A7264] hover:text-[#11241A] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[48px] rounded-xl bg-[#0B3B24] hover:bg-[#14532D] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In as {t.roles[authRoleTab]}</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* FARMER REGISTRATION FORM */}
            {effectiveMode === 'register' && authRoleTab === 'farmer' && (
              <form onSubmit={handleFarmerRegister} className="space-y-3 animate-fade-up">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={farmerName}
                      onChange={(e) => setFarmerName(e.target.value)}
                      placeholder="Ramesh Deshmukh"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      Mobile Number (+91) *
                    </label>
                    <input
                      type="tel"
                      required
                      value={farmerPhone}
                      onChange={(e) => setFarmerPhone(e.target.value)}
                      placeholder="9823451042"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">Village *</label>
                    <input
                      type="text"
                      required
                      value={farmerVillage}
                      onChange={(e) => setFarmerVillage(e.target.value)}
                      placeholder="Niphad"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">District *</label>
                    <input
                      type="text"
                      required
                      value={farmerDistrict}
                      onChange={(e) => setFarmerDistrict(e.target.value)}
                      placeholder="Nashik"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">State</label>
                    <select
                      value={farmerState}
                      onChange={(e) => setFarmerState(e.target.value)}
                      className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    >
                      {STATE_OPTIONS.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      Preferred Language *
                    </label>
                    <select
                      value={farmerPrefLang}
                      onChange={(e) => setFarmerPrefLang(e.target.value as Language)}
                      className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    >
                      <option value="en">English</option>
                      <option value="hi">हिन्दी</option>
                      <option value="mr">मराठी</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">Acres</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={farmerAcreage}
                      onChange={(e) => setFarmerAcreage(e.target.value)}
                      className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#11241A] mb-1">
                    Email (optional)
                  </label>
                  <input
                    type="email"
                    value={farmerEmail}
                    onChange={(e) => setFarmerEmail(e.target.value)}
                    placeholder="Optional — mobile number works for sign in"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#11241A] mb-1">Primary Crops</label>
                  <div className="flex flex-wrap gap-1.5">
                    {CROP_OPTIONS.map((crop) => {
                      const active = farmerCrops.includes(crop);
                      return (
                        <button
                          key={crop}
                          type="button"
                          onClick={() => toggleCrop(crop)}
                          className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            active
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-[#FAF9F5] text-[#354E40] border-[#D7D1C0]'
                          }`}
                        >
                          {crop}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      Password (8+ chars) *
                    </label>
                    <input
                      type="password"
                      required
                      value={farmerPassword}
                      onChange={(e) => setFarmerPassword(e.target.value)}
                      placeholder="Letters + numbers"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      Confirm Password *
                    </label>
                    <input
                      type="password"
                      required
                      value={farmerConfirmPassword}
                      onChange={(e) => setFarmerConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[46px] rounded-xl bg-[#0B3B24] hover:bg-[#14532D] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Creating Farmer Account...</span>
                    </>
                  ) : (
                    <span>Register Farmer Account</span>
                  )}
                </button>
              </form>
            )}

            {/* BUYER REGISTRATION FORM */}
            {effectiveMode === 'register' && authRoleTab === 'buyer' && (
              <form onSubmit={handleBuyerRegister} className="space-y-3 animate-fade-up">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      Business / Company Name *
                    </label>
                    <div className="relative">
                      <Building2 className="h-3.5 w-3.5 text-[#5A7264] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={buyerBusinessName}
                        onChange={(e) => setBuyerBusinessName(e.target.value)}
                        placeholder="Deccan Agro Processors"
                        className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      Contact Person *
                    </label>
                    <div className="relative">
                      <User className="h-3.5 w-3.5 text-[#5A7264] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={buyerContactName}
                        onChange={(e) => setBuyerContactName(e.target.value)}
                        placeholder="Ananya Kulkarni"
                        className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      Business Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={buyerEmail}
                      onChange={(e) => setBuyerEmail(e.target.value)}
                      placeholder="buyer@deccanagro.in"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      Contact Mobile (+91) *
                    </label>
                    <input
                      type="tel"
                      required
                      value={buyerPhone}
                      onChange={(e) => setBuyerPhone(e.target.value)}
                      placeholder="9819077214"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      City / APMC Hub *
                    </label>
                    <input
                      type="text"
                      required
                      value={buyerDistrict}
                      onChange={(e) => setBuyerDistrict(e.target.value)}
                      placeholder="Navi Mumbai"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">State</label>
                    <select
                      value={buyerState}
                      onChange={(e) => setBuyerState(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    >
                      {STATE_OPTIONS.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      GSTIN Number *
                    </label>
                    <input
                      type="text"
                      required
                      value={buyerGst}
                      onChange={(e) => setBuyerGst(e.target.value)}
                      placeholder="27AAACD1234F1Z5"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      APMC Trader License *
                    </label>
                    <input
                      type="text"
                      required
                      value={buyerApmcLicense}
                      onChange={(e) => setBuyerApmcLicense(e.target.value)}
                      placeholder="APMC-MH-88421"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold uppercase"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#11241A] mb-1">
                    Verification Document (GST / APMC PDF or Image)
                  </label>
                  <label className="min-h-[42px] px-3 rounded-xl border border-dashed border-[#B9B29F] bg-[#FAF9F5] flex items-center justify-between gap-2 text-xs font-semibold text-[#354E40] cursor-pointer hover:bg-emerald-50">
                    <span className="inline-flex items-center gap-2 truncate">
                      {buyerDocName ? (
                        <FileCheck2 className="h-4 w-4 text-emerald-700 shrink-0" />
                      ) : (
                        <Upload className="h-4 w-4 text-[#5A7264] shrink-0" />
                      )}
                      <span className="truncate">
                        {buyerDocName || 'Attach GST / APMC License certificate'}
                      </span>
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) setBuyerDocName(`${f.name} (${Math.ceil(f.size / 1024)} KB)`);
                      }}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      Password (8+ chars) *
                    </label>
                    <input
                      type="password"
                      required
                      value={buyerPassword}
                      onChange={(e) => setBuyerPassword(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      Confirm Password *
                    </label>
                    <input
                      type="password"
                      required
                      value={buyerConfirmPassword}
                      onChange={(e) => setBuyerConfirmPassword(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[46px] rounded-xl bg-[#0B3B24] hover:bg-[#14532D] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Submitting Buyer KYC...</span>
                    </>
                  ) : (
                    <span>Register Verified Buyer</span>
                  )}
                </button>
              </form>
            )}

            {/* FPO REGISTRATION FORM */}
            {effectiveMode === 'register' && authRoleTab === 'fpo' && (
              <form onSubmit={handleFpoRegister} className="space-y-3 animate-fade-up">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      FPO / Organization Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={fpoOrgName}
                      onChange={(e) => setFpoOrgName(e.target.value)}
                      placeholder="Sahyadri Krishi FPO"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      FPO Reg. / CIN / SFAC ID *
                    </label>
                    <input
                      type="text"
                      required
                      value={fpoRegNumber}
                      onChange={(e) => setFpoRegNumber(e.target.value)}
                      placeholder="FPO-MH-2026-418"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      Representative Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={fpoRepName}
                      onChange={(e) => setFpoRepName(e.target.value)}
                      placeholder="Vikram Patil"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      Representative Mobile (+91) *
                    </label>
                    <input
                      type="tel"
                      required
                      value={fpoPhone}
                      onChange={(e) => setFpoPhone(e.target.value)}
                      placeholder="9422288310"
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#11241A] mb-1">
                    Official FPO Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={fpoEmail}
                    onChange={(e) => setFpoEmail(e.target.value)}
                    placeholder="ops@sahyadrifpo.org"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">Cluster *</label>
                    <input
                      type="text"
                      required
                      value={fpoVillage}
                      onChange={(e) => setFpoVillage(e.target.value)}
                      placeholder="Lasalgaon"
                      className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">District *</label>
                    <input
                      type="text"
                      required
                      value={fpoDistrict}
                      onChange={(e) => setFpoDistrict(e.target.value)}
                      placeholder="Nashik"
                      className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">Members</label>
                    <input
                      type="number"
                      min="10"
                      value={fpoMemberCount}
                      onChange={(e) => setFpoMemberCount(e.target.value)}
                      className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#11241A] mb-1">State</label>
                  <select
                    value={fpoState}
                    onChange={(e) => setFpoState(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                  >
                    {STATE_OPTIONS.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      Password (8+ chars) *
                    </label>
                    <input
                      type="password"
                      required
                      value={fpoPassword}
                      onChange={(e) => setFpoPassword(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#11241A] mb-1">
                      Confirm Password *
                    </label>
                    <input
                      type="password"
                      required
                      value={fpoConfirmPassword}
                      onChange={(e) => setFpoConfirmPassword(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[#CFC9B8] bg-[#FAF9F5] text-xs font-semibold"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[46px] rounded-xl bg-[#0B3B24] hover:bg-[#14532D] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Onboarding FPO...</span>
                    </>
                  ) : (
                    <span>Register FPO Organization</span>
                  )}
                </button>
              </form>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}
