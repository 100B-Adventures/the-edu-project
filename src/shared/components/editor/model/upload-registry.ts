/** 노드에 덮을 속성. null 은 실패해서 지울 것. */
export type UploadResult = Record<string, unknown> | null;

// 이 화면에서 시작한 업로드. 'sending' 은 진행 중, 나머지는 끝난 결과.
const uploads = new Map<string, UploadResult | 'sending'>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

export const startUpload = (id: string) => {
  uploads.set(id, 'sending');
  notify();
};

export const finishUpload = (id: string, result: UploadResult) => {
  uploads.set(id, result);
  notify();
};

export const uploadState = (id: string) => uploads.get(id);

/** 업로드가 시작되고 끝날 때 다시 그리게 한다(편집기에 결과를 못 넣어도 잠금이 풀린다). */
export const subscribeUploads = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
