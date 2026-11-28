/** Minimal IndexedDB layer for the offline build (no server, no native SQLite). */

const DB_NAME = "kotoba-local";
const DB_VERSION = 1;

export const STORES = {
  cards: "cards",
  reviews: "reviews",
  sessions: "sessions",
  favorites: "favorites",
  mistakes: "mistakes",
  settings: "settings",
} as const;

export interface CardRow {
  id: string;
  state: number;
  stability: number;
  difficulty: number;
  dueAt: number;
  lastReviewAt: number | null;
  reps: number;
  lapses: number;
  learningSteps: number;
  scheduledDays: number;
  elapsedDays: number;
  introducedAt: number;
  updatedAt: number;
}

export interface ReviewRow {
  id?: number;
  wordId: string;
  rating: number;
  mode: string;
  reviewedAt: number;
  durationMs: number;
  stateBefore: number;
  stateAfter: number;
  stabilityBefore: number;
  stabilityAfter: number;
  difficultyBefore: number;
  difficultyAfter: number;
  scheduledDays: number;
  elapsedDays: number;
}

export interface SessionRow {
  id?: number;
  kind: string;
  startedAt: number;
  endedAt: number;
  total: number;
  correct: number;
  newCount: number;
  reviewCount: number;
  durationMs: number;
}

export interface FavoriteRow {
  id: string;
  createdAt: number;
}

export interface MistakeRow {
  id?: number;
  wordId: string;
  questionType: string;
  createdAt: number;
  resolvedAt: number | null;
}

export interface SettingRow {
  key: string;
  value: unknown;
}

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("当前环境不支持 IndexedDB，无法保存学习记录"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.cards)) db.createObjectStore(STORES.cards, { keyPath: "id" });
      if (!db.objectStoreNames.contains(STORES.reviews)) db.createObjectStore(STORES.reviews, { keyPath: "id", autoIncrement: true });
      if (!db.objectStoreNames.contains(STORES.sessions)) db.createObjectStore(STORES.sessions, { keyPath: "id", autoIncrement: true });
      if (!db.objectStoreNames.contains(STORES.favorites)) db.createObjectStore(STORES.favorites, { keyPath: "id" });
      if (!db.objectStoreNames.contains(STORES.mistakes)) db.createObjectStore(STORES.mistakes, { keyPath: "id", autoIncrement: true });
      if (!db.objectStoreNames.contains(STORES.settings)) db.createObjectStore(STORES.settings, { keyPath: "key" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("无法打开本地数据库"));
  });
  return dbPromise;
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB 操作失败"));
  });
}

async function store(name: string, mode: IDBTransactionMode): Promise<IDBObjectStore> {
  const db = await openDB();
  return db.transaction(name, mode).objectStore(name);
}

export async function getAll<T>(name: string): Promise<T[]> {
  const objectStore = await store(name, "readonly");
  return requestToPromise(objectStore.getAll() as IDBRequest<T[]>);
}

export async function put<T>(name: string, value: T): Promise<void> {
  const objectStore = await store(name, "readwrite");
  await requestToPromise(objectStore.put(value as unknown as object));
}

export async function add<T>(name: string, value: T): Promise<number> {
  const objectStore = await store(name, "readwrite");
  const key = await requestToPromise(objectStore.add(value as unknown as object));
  return Number(key);
}

export async function remove(name: string, key: IDBValidKey): Promise<void> {
  const objectStore = await store(name, "readwrite");
  await requestToPromise(objectStore.delete(key));
}

export async function clear(names: string[]): Promise<void> {
  const db = await openDB();
  const transaction = db.transaction(names, "readwrite");
  for (const name of names) transaction.objectStore(name).clear();
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error("清空本地数据失败"));
    transaction.onabort = () => reject(transaction.error || new Error("清空本地数据失败"));
  });
}
