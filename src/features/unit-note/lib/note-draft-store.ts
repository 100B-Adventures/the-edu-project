const DB_NAME = 'odokgong-note-drafts';
const STORE_NAME = 'drafts';

/** 여는 요청, 그리고 읽기 트랜잭션이 이 시간 안에 답하지 않으면 실패로 친다(화면이 잠긴 채 남지 않게). */
const TIMEOUT_MS = 4000;

/**
 * 읽지 못한 칸은 무엇이 있는지 모르므로 덮지도 지우지도 않는다. 부르는 화면마다 막으면 한 곳만 빠져도 초안이 지워져서
 * 저장소에서 막는다. 실패 뒤에 시작한 읽기가 성공해야 풀린다.
 */
const failedReads = new Map<string, number>();
/** 성공한 읽기 가운데 가장 늦게 시작한 것의 순번. 그보다 먼저 시작한 읽기의 늦은 실패는 잠그지 않는다. */
const succeededReads = new Map<string, number>();
let sequence = 0;

/** 트랜잭션 한 번. 연결 실패·무응답·오류·abort(용량 초과 등)는 모두 거절로 끝난다. */
const run = <T>(
  mode: IDBTransactionMode,
  job: (store: IDBObjectStore) => IDBRequest<T> | IDBRequest<IDBValidKey>
) =>
  new Promise<unknown>((resolve, reject) => {
    const open = indexedDB.open(DB_NAME, 1);
    let gaveUp = false;
    const giveUp = (reason: string) => {
      gaveUp = true;
      clearTimeout(timer);
      reject(new Error(reason));
    };
    let timer = setTimeout(() => giveUp('draft open timeout'), TIMEOUT_MS);
    open.onblocked = () => giveUp('draft open blocked');
    open.onupgradeneeded = () => open.result.createObjectStore(STORE_NAME);
    open.onerror = () => {
      clearTimeout(timer);
      reject(open.error ?? new Error('draft open'));
    };
    open.onsuccess = () => {
      // 이미 실패로 알린 뒤에 늦게 열리면 아무것도 쓰지 않는다.
      if (gaveUp) return open.result.close();
      clearTimeout(timer);
      try {
        const transaction = open.result.transaction(STORE_NAME, mode);
        const fail = () => {
          clearTimeout(timer);
          reject(transaction.error ?? new Error('draft aborted'));
        };
        transaction.onerror = fail;
        transaction.onabort = fail;
        const request = job(transaction.objectStore(STORE_NAME));
        transaction.oncomplete = () => {
          clearTimeout(timer);
          resolve(request.result);
        };
        // 읽는 동안 화면이 잠겨 있어 읽기에만 상한을 둔다. 사진이 든 큰 초안의 쓰기는 끊지 않는다.
        if (mode === 'readonly')
          timer = setTimeout(() => {
            giveUp('draft read timeout');
            transaction.abort();
          }, TIMEOUT_MS);
      } catch (error) {
        reject(error);
      }
    };
  });

export const saveNoteDraft = async (key: string, handwriting: string) => {
  if (failedReads.has(key)) throw new Error('draft unreadable');
  await run('readwrite', (store) => store.put(handwriting, key));
};

/** 이 기기에 남겨 둔 초안(시안 E-NWR-5 "이어 쓰기"). 없으면 null. 읽지 못해도 null 이되 `onError` 로 알린다. */
export const loadNoteDraft = async (
  key: string,
  onError?: () => void
): Promise<string | null> => {
  if (typeof indexedDB === 'undefined') return null;
  const started = ++sequence;
  try {
    const value = await run('readonly', (store) => store.get(key));
    succeededReads.set(key, Math.max(started, succeededReads.get(key) ?? 0));
    if (started > (failedReads.get(key) ?? 0)) failedReads.delete(key);
    return typeof value === 'string' ? value : null;
  } catch {
    if (started > (succeededReads.get(key) ?? 0))
      failedReads.set(key, ++sequence);
    onError?.();
    return null;
  }
};

/** 서버에 저장했거나 학생이 지운 초안을 치운다. 치우지 못했으면 false. */
export const clearNoteDraft = async (key: string): Promise<boolean> => {
  if (typeof indexedDB === 'undefined') return true;
  if (failedReads.has(key)) return false;
  try {
    await run('readwrite', (store) => store.delete(key));
    return true;
  } catch {
    return false;
  }
};
