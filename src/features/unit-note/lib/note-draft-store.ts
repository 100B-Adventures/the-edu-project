const DB_NAME = 'odokgong-note-drafts';
const STORE_NAME = 'drafts';

/** 트랜잭션 한 번. 연결 실패·오류·abort(용량 초과 등)는 모두 거절로 끝난다. */
const run = <T>(
  mode: IDBTransactionMode,
  job: (store: IDBObjectStore) => IDBRequest<T> | IDBRequest<IDBValidKey>
) =>
  new Promise<unknown>((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE_NAME);
    open.onerror = () => reject(open.error ?? new Error('draft open'));
    open.onsuccess = () => {
      try {
        const transaction = open.result.transaction(STORE_NAME, mode);
        const fail = () =>
          reject(transaction.error ?? new Error('draft aborted'));
        transaction.onerror = fail;
        transaction.onabort = fail;
        const request = job(transaction.objectStore(STORE_NAME));
        transaction.oncomplete = () => resolve(request.result);
      } catch (error) {
        reject(error);
      }
    };
  });

export const saveNoteDraft = async (key: string, handwriting: string) => {
  await run('readwrite', (store) => store.put(handwriting, key));
};

/** 이 기기에 남겨 둔 초안(시안 E-NWR-5 "이어 쓰기"). 없으면 null. 읽지 못해도 null 이되 `onError` 로 알린다. */
export const loadNoteDraft = async (
  key: string,
  onError?: () => void
): Promise<string | null> => {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const value = await run('readonly', (store) => store.get(key));
    return typeof value === 'string' ? value : null;
  } catch {
    onError?.();
    return null;
  }
};

/** 서버에 저장했거나 학생이 지운 초안을 치운다. 치우지 못했으면 false. */
export const clearNoteDraft = async (key: string): Promise<boolean> => {
  if (typeof indexedDB === 'undefined') return true;
  try {
    await run('readwrite', (store) => store.delete(key));
    return true;
  } catch {
    return false;
  }
};
