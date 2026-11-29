import { getFirebaseDatabase, isFirebaseReady } from '../../config/firebase.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/errors.js';
import { assertSafeDbPath } from '../../utils/validation.js';

/**
 * Development-only in-memory RTDB mirror used ONLY when DEV_AUTH_BYPASS=true
 * and Firebase Admin credentials are not yet configured locally.
 */
const devStore: Record<string, unknown> = {};

function getByPath(root: Record<string, unknown>, path: string): unknown {
  const parts = path.split('/').filter(Boolean);
  let cur: unknown = root;
  for (const part of parts) {
    if (cur === null || typeof cur !== 'object') return null;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur === undefined ? null : structuredClone(cur);
}

function setByPath(root: Record<string, unknown>, path: string, value: unknown): void {
  const parts = path.split('/').filter(Boolean);
  if (parts.length === 0) return;
  let cur: Record<string, unknown> = root;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (cur[part] === null || typeof cur[part] !== 'object') {
      cur[part] = {};
    }
    cur = cur[part] as Record<string, unknown>;
  }
  const last = parts[parts.length - 1];
  if (value === null) {
    delete cur[last];
  } else {
    cur[last] = structuredClone(value);
  }
}

function shouldUseDevStore(): boolean {
  return !isFirebaseReady() && env.DEV_AUTH_BYPASS && env.NODE_ENV !== 'production';
}

function ensureDatabase() {
  if (!isFirebaseReady()) {
    throw new AppError(
      503,
      'FIREBASE_NOT_CONFIGURED',
      'Firebase Realtime Database is not configured. Set FIREBASE_DATABASE_URL and credentials.'
    );
  }
  return getFirebaseDatabase();
}

export async function dbGet<T>(path: string): Promise<T | null> {
  const safePath = assertSafeDbPath(path);
  if (shouldUseDevStore()) {
    return getByPath(devStore, safePath) as T | null;
  }
  const db = ensureDatabase();
  const snap = await db.ref(safePath).get();
  return snap.exists() ? (snap.val() as T) : null;
}

export async function dbSet<T>(path: string, value: T): Promise<void> {
  const safePath = assertSafeDbPath(path);
  if (shouldUseDevStore()) {
    setByPath(devStore, safePath, value);
    return;
  }
  const db = ensureDatabase();
  await db.ref(safePath).set(value);
}

export async function dbUpdate(path: string, updates: Record<string, unknown>): Promise<void> {
  const safePath = assertSafeDbPath(path);
  if (shouldUseDevStore()) {
    const existing = (getByPath(devStore, safePath) as Record<string, unknown> | null) ?? {};
    setByPath(devStore, safePath, { ...existing, ...updates });
    return;
  }
  const db = ensureDatabase();
  await db.ref(safePath).update(updates);
}

export async function dbPush<T extends Record<string, unknown>>(
  path: string,
  value: T
): Promise<string> {
  const safePath = assertSafeDbPath(path);
  if (shouldUseDevStore()) {
    const key = `dev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    setByPath(devStore, `${safePath}/${key}`, { ...value, id: value.id ?? key });
    return key;
  }
  const db = ensureDatabase();
  const newRef = db.ref(safePath).push();
  const key = newRef.key!;
  await newRef.set({ ...value, id: value.id ?? key });
  return key;
}

export async function dbRemove(path: string): Promise<void> {
  const safePath = assertSafeDbPath(path);
  if (shouldUseDevStore()) {
    setByPath(devStore, safePath, null);
    return;
  }
  const db = ensureDatabase();
  await db.ref(safePath).remove();
}

export async function dbQueryLast<T>(
  path: string,
  orderByField: string,
  limit: number
): Promise<T[]> {
  const safePath = assertSafeDbPath(path);
  if (shouldUseDevStore()) {
    const raw = (getByPath(devStore, safePath) as Record<string, T> | null) ?? {};
    return Object.values(raw)
      .sort((a, b) => {
        const av = Number((a as Record<string, unknown>)[orderByField] ?? 0);
        const bv = Number((b as Record<string, unknown>)[orderByField] ?? 0);
        return bv - av;
      })
      .slice(0, limit);
  }
  const db = ensureDatabase();
  const snap = await db.ref(safePath).orderByChild(orderByField).limitToLast(limit).get();
  if (!snap.exists()) return [];
  const items: T[] = [];
  snap.forEach((child) => {
    items.push(child.val() as T);
  });
  return items.reverse();
}

export function clearDevStoreForTesting(): void {
  for (const key of Object.keys(devStore)) {
    delete devStore[key];
  }
}
