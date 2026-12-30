import { timeoutSignal } from '@/shared/lib/with-timeout';

/** 응답 없는 올리기가 끝없이 '올리는 중'으로 남지 않게 끊는다. 30초에 1MB 마다 10초(느린 회선의 30MB 도 통과). */
export const putSignal = (file: File): AbortSignal | undefined =>
  timeoutSignal(30_000 + Math.ceil(file.size / (1024 * 1024)) * 10_000);

/** 업로드 주소를 받는 요청도 응답이 없으면 끊는다. */
export const PRESIGN_REQUEST = { timeout: 30_000 };
