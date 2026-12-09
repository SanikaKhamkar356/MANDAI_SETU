import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { getFirebaseServices } from '../lib/firebase';
import type { SavedComparison } from '../types/mandisetu';

const LOCAL_STORAGE_KEY = 'mandisetu_saved_comparisons_v1';

function readLocalComparisons(): SavedComparison[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedComparison[]) : [];
  } catch {
    return [];
  }
}

function writeLocalComparisons(items: SavedComparison[]): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(items.slice(0, 20)));
  } catch {
    // ignore storage quota errors
  }
}

export async function loadSavedComparisons(uid?: string): Promise<SavedComparison[]> {
  const local = readLocalComparisons();
  if (!uid) return local;

  const services = getFirebaseServices();
  if (!services) return local;

  try {
    const q = query(
      collection(services.db, 'users', uid, 'savedComparisons'),
      orderBy('savedAt', 'desc')
    );
    const snap = await getDocs(q);
    const remote = snap.docs.map((d) => d.data() as SavedComparison);
    if (remote.length > 0) {
      writeLocalComparisons(remote);
      return remote;
    }
    return local;
  } catch {
    return local;
  }
}

export async function saveComparisonSnapshot(
  item: SavedComparison,
  uid?: string
): Promise<SavedComparison[]> {
  const current = readLocalComparisons().filter((c) => c.id !== item.id);
  const next = [item, ...current].slice(0, 20);
  writeLocalComparisons(next);

  if (uid) {
    const services = getFirebaseServices();
    if (services) {
      try {
        await setDoc(doc(services.db, 'users', uid, 'savedComparisons', item.id), item);
      } catch {
        // local persistence remains intact if Firestore rules or network fail
      }
    }
  }
  return next;
}

export async function deleteSavedComparison(
  id: string,
  uid?: string
): Promise<SavedComparison[]> {
  const next = readLocalComparisons().filter((c) => c.id !== id);
  writeLocalComparisons(next);

  if (uid) {
    const services = getFirebaseServices();
    if (services) {
      try {
        await deleteDoc(doc(services.db, 'users', uid, 'savedComparisons', id));
      } catch {
        // ignore remote delete fallback
      }
    }
  }
  return next;
}
