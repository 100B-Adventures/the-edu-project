/**
 * 끝나지 않을 수 있는 준비 단계(그림 만들기, 업로드 주소 받기, 올리기, 동의 조회)에 시간 제한을 둔다.
 * 시간이 지나면 거절해, 저장·제출 버튼이 요청도 없이 끝없이 도는 것을 막고 학생이 쓴 필기를 둔 채 다시 시도하게 한다.
 * 제한은 기다리기만 멈춘다. 이미 나간 요청은 되돌리지 않으므로 서버에 글이 생기는 요청(노트 만들기)에는 쓰지 않는다.
 */
export const withTimeout = <T>(
  promise: Promise<T>,
  ms: number,
  message: string
): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });

/** fetch 에 쓰는 시간 제한 신호. 지원하지 않는 환경이면 undefined(제한 없음). */
export const timeoutSignal = (ms: number): AbortSignal | undefined =>
  typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
    ? AbortSignal.timeout(ms)
    : undefined;
