import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile as updateFirebaseAuthProfile,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { getFirebaseServices } from '../lib/firebase';
import type { Language, UserProfile, UserRole } from '../types/mandisetu';

export interface FarmerRegisterPayload {
  name: string;
  phone: string;
  email?: string;
  district: string;
  village: string;
  state: string;
  preferredLanguage: Language;
  acreage: number;
  primaryCrops: string[];
  password: string;
}

export interface BuyerRegisterPayload {
  businessName: string;
  contactName: string;
  email: string;
  phone: string;
  district: string;
  state: string;
  gstNumber: string;
  apmcLicenseNumber: string;
  verificationDocName: string;
  preferredLanguage: Language;
  password: string;
}

export interface FpoRegisterPayload {
  organizationName: string;
  fpoRegistrationNumber: string;
  representativeName: string;
  email: string;
  phone: string;
  village: string;
  district: string;
  state: string;
  memberCount: number;
  preferredLanguage: Language;
  password: string;
}

export function normalizeIndianMobile(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits;
}

export function isValidIndianMobile(raw: string): boolean {
  return /^[6-9]\d{9}$/.test(normalizeIndianMobile(raw));
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Allows Farmers without an email address to authenticate via Firebase Email/Password
 * using a deterministic non-routable auth identifier while storing their phone cleanly.
 * Never exposes or stores plaintext passwords anywhere.
 */
export function resolveFarmerAuthEmail(identifier: string): string {
  const trimmed = identifier.trim();
  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }
  const digits = normalizeIndianMobile(trimmed);
  return `farmer.${digits}@mandisetu.auth`;
}

export function mapFirebaseError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this mobile number or email already exists. Please sign in instead.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid credentials. Please verify your mobile/email and password.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 8 characters with letters and numbers.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a few minutes before trying again.';
    case 'auth/network-request-failed':
      return 'Network error while reaching Firebase. Check your internet connection or emulator.';
    case 'permission-denied':
      return 'Firestore permission denied by security rules. Ensure your role and account are authorized.';
    default:
      if (error instanceof Error && error.message) {
        return error.message;
      }
      return 'Authentication failed. Please try again.';
  }
}

function requireFirebase() {
  const services = getFirebaseServices();
  if (!services) {
    throw new Error(
      'Firebase is not configured yet. Add VITE_FIREBASE_* keys to .env.local (or enable VITE_USE_FIREBASE_EMULATOR=true).'
    );
  }
  return services;
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const { db } = requireFirebase();
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  const data = snap.data() as UserProfile;
  return { ...data, uid };
}

export async function registerFarmerAccount(payload: FarmerRegisterPayload): Promise<UserProfile> {
  const { auth, db } = requireFirebase();
  const mobile = normalizeIndianMobile(payload.phone);
  if (!isValidIndianMobile(mobile)) {
    throw new Error('Enter a valid 10-digit Indian mobile number starting with 6–9.');
  }
  if (payload.email && !isValidEmail(payload.email)) {
    throw new Error('Please enter a valid email address or leave email blank.');
  }

  const authEmail = payload.email?.trim()
    ? payload.email.trim().toLowerCase()
    : resolveFarmerAuthEmail(mobile);

  const cred = await createUserWithEmailAndPassword(auth, authEmail, payload.password);
  await updateFirebaseAuthProfile(cred.user, { displayName: payload.name.trim() });

  const profile: UserProfile = {
    uid: cred.user.uid,
    role: 'farmer',
    name: payload.name.trim(),
    email: payload.email?.trim() ? payload.email.trim().toLowerCase() : '',
    phone: `+91 ${mobile}`,
    village: payload.village.trim(),
    district: payload.district.trim(),
    state: payload.state.trim(),
    preferredLanguage: payload.preferredLanguage,
    verificationStatus: 'active',
    kycVerified: false,
    fpoName: 'Sahyadri Krishi Collective FPO',
    acreage: payload.acreage,
    primaryCrops: payload.primaryCrops.length > 0 ? payload.primaryCrops : ['Red Onion'],
    upiMasked: 'Not linked yet',
  };

  await setDoc(doc(db, 'users', cred.user.uid), {
    ...profile,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return profile;
}

export async function registerBuyerAccount(payload: BuyerRegisterPayload): Promise<UserProfile> {
  const { auth, db } = requireFirebase();
  const mobile = normalizeIndianMobile(payload.phone);
  if (!isValidEmail(payload.email)) {
    throw new Error('Enter a valid business email address.');
  }
  if (!isValidIndianMobile(mobile)) {
    throw new Error('Enter a valid 10-digit contact mobile number.');
  }

  const cred = await createUserWithEmailAndPassword(
    auth,
    payload.email.trim().toLowerCase(),
    payload.password
  );
  await updateFirebaseAuthProfile(cred.user, { displayName: payload.contactName.trim() });

  const profile: UserProfile = {
    uid: cred.user.uid,
    role: 'buyer',
    name: payload.contactName.trim(),
    contactName: payload.contactName.trim(),
    businessName: payload.businessName.trim(),
    email: payload.email.trim().toLowerCase(),
    phone: `+91 ${mobile}`,
    village: `${payload.district.trim()} Trade Hub`,
    district: payload.district.trim(),
    state: payload.state.trim(),
    preferredLanguage: payload.preferredLanguage,
    verificationStatus: 'pending',
    kycVerified: false,
    fpoName: payload.businessName.trim(),
    gstNumber: payload.gstNumber.trim().toUpperCase(),
    apmcLicenseNumber: payload.apmcLicenseNumber.trim().toUpperCase(),
    verificationDocName: payload.verificationDocName || 'GST_APMC_Certificate.pdf',
    acreage: 0,
    primaryCrops: ['Soybean', 'Red Onion'],
    upiMasked: 'Escrow pending KYC',
  };

  await setDoc(doc(db, 'users', cred.user.uid), {
    ...profile,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const ts = new Date().toISOString();
  await setDoc(doc(db, 'buyerPublicProfiles', cred.user.uid), {
    buyerUid: cred.user.uid,
    businessName: profile.businessName,
    district: profile.district,
    state: profile.state,
    verificationStatus: 'pending',
    preferredCommodities: profile.primaryCrops,
    updatedAt: ts,
  });

  await setDoc(doc(db, 'buyerVerificationRequests', cred.user.uid), {
    buyerUid: cred.user.uid,
    businessName: profile.businessName,
    contactName: profile.contactName,
    gstNumber: profile.gstNumber,
    apmcLicenseNumber: profile.apmcLicenseNumber,
    verificationDocName: profile.verificationDocName,
    registeredAddress: `${profile.district} APMC Hub`,
    district: profile.district,
    state: profile.state,
    preferredCommodities: profile.primaryCrops,
    status: 'pending',
    submittedAt: ts,
    updatedAt: ts,
  });

  return profile;
}

export async function registerFpoAccount(payload: FpoRegisterPayload): Promise<UserProfile> {
  const { auth, db } = requireFirebase();
  const mobile = normalizeIndianMobile(payload.phone);
  if (!isValidEmail(payload.email)) {
    throw new Error('Enter a valid official FPO email address.');
  }
  if (!isValidIndianMobile(mobile)) {
    throw new Error('Enter a valid 10-digit representative mobile number.');
  }

  const cred = await createUserWithEmailAndPassword(
    auth,
    payload.email.trim().toLowerCase(),
    payload.password
  );
  await updateFirebaseAuthProfile(cred.user, { displayName: payload.representativeName.trim() });

  const profile: UserProfile = {
    uid: cred.user.uid,
    role: 'fpo',
    name: payload.representativeName.trim(),
    representativeName: payload.representativeName.trim(),
    organizationName: payload.organizationName.trim(),
    fpoName: payload.organizationName.trim(),
    fpoRegistrationNumber: payload.fpoRegistrationNumber.trim().toUpperCase(),
    memberCount: payload.memberCount,
    email: payload.email.trim().toLowerCase(),
    phone: `+91 ${mobile}`,
    village: payload.village.trim(),
    district: payload.district.trim(),
    state: payload.state.trim(),
    preferredLanguage: payload.preferredLanguage,
    verificationStatus: 'pending',
    kycVerified: false,
    acreage: 0,
    primaryCrops: ['Red Onion', 'Soybean', 'Tur Dal'],
    upiMasked: 'FPO Treasury pending KYC',
  };

  await setDoc(doc(db, 'users', cred.user.uid), {
    ...profile,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return profile;
}

export async function signInWithRole(
  expectedRole: UserRole,
  identifier: string,
  password: string
): Promise<UserProfile> {
  const { auth } = requireFirebase();
  const authEmail =
    expectedRole === 'farmer'
      ? resolveFarmerAuthEmail(identifier)
      : identifier.trim().toLowerCase();

  if (!isValidEmail(authEmail)) {
    throw new Error(
      expectedRole === 'farmer'
        ? 'Enter a valid 10-digit mobile number or registered email address.'
        : 'Enter a valid registered email address.'
    );
  }

  const cred = await signInWithEmailAndPassword(auth, authEmail, password);

  // Verify authoritative custom claims for admin if present, and Firestore profile role
  const tokenResult = await cred.user.getIdTokenResult();
  const profile = await fetchUserProfile(cred.user.uid);

  if (!profile) {
    await signOut(auth);
    throw new Error(
      'User profile not found in Firestore. Please contact support or complete registration.'
    );
  }

  if (expectedRole === 'admin') {
    const hasAdminRole = profile.role === 'admin' || tokenResult.claims.role === 'admin';
    if (!hasAdminRole) {
      await signOut(auth);
      throw new Error(
        'Access denied: This account does not have provisioned Administrator privileges.'
      );
    }
  } else if (profile.role !== expectedRole) {
    await signOut(auth);
    throw new Error(
      `This account is registered as "${profile.role.toUpperCase()}". Please use the ${profile.role.toUpperCase()} login tab.`
    );
  }

  return profile;
}

export async function saveUserProfilePatch(
  uid: string,
  patch: Partial<UserProfile>
): Promise<void> {
  const { db } = requireFirebase();
  // Strip immutable/privileged fields so Firestore security rules allow owner updates cleanly
  const {
    uid: _uid,
    role: _role,
    verificationStatus: _vs,
    kycVerified: _kyc,
    ...safePatch
  } = patch;

  await updateDoc(doc(db, 'users', uid), {
    ...safePatch,
    updatedAt: serverTimestamp(),
  });
}

export async function signOutAccount(): Promise<void> {
  const services = getFirebaseServices();
  if (!services) return;
  await signOut(services.auth);
}

export function getAuthDisplayEmail(user: User): string {
  return user.email || '';
}
