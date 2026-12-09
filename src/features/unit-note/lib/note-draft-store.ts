const DB_NAME = 'odokgong-note-drafts';
const STORE_NAME = 'drafts';

export const saveNoteDraft = (key: string, handwriting: string) =>
  new Promise<void>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const transaction = request.result.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).put(handwriting, key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  });

const openStore = () =>
  new Promise<IDBDatabase | null>((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
    request.onerror = () => resolve(null);
    request.onsuccess = () => resolve(request.result);
  });

/** 이 기기에 남겨 둔 초안(시안 E-NWR-5 "이어 쓰기"). 없거나 저장소가 막혀 있으면 null. */
export const loadNoteDraft = async (key: string): Promise<string | null> => {
  const db = await openStore();
  if (!db) return null;
  return new Promise((resolve) => {
    const request = db
      .transaction(STORE_NAME, 'readonly')
      .objectStore(STORE_NAME)
      .get(key);
    request.onsuccess = () =>
      resolve(typeof request.result === 'string' ? request.result : null);
    request.onerror = () => resolve(null);
  });
};

/** 서버에 저장했거나 학생이 지운 초안을 치운다. */
export const clearNoteDraft = async (key: string): Promise<void> => {
  const db = await openStore();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).delete(key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => resolve();
  });
};
