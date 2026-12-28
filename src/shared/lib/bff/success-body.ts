const JSON_TYPE = /^application\/([\w.+-]+\+)?json\b/i;

/**
 * 성공 응답에서 화면에 흘려보낼 본문. 보낼 것이 없으면 null 이다.
 * JSON 이 아니면 내보내지 않는다. fetch 가 리다이렉트를 따라가므로 외부 HTML 이 우리 출처로 나갈 수 있다.
 * 길이 헤더가 없는 빈 본문도 가려야 해서 첫 조각만 먼저 읽고, 나머지는 읽는 만큼 넘긴다.
 */
export const successBody = async (
  response: Response
): Promise<ReadableStream<Uint8Array> | null> => {
  if (!response.body) return null;
  const contentType = response.headers.get('Content-Type');
  if (contentType && !JSON_TYPE.test(contentType)) {
    await response.body.cancel();
    return null;
  }

  const reader = response.body.getReader();
  let first = await reader.read();
  while (!first.done && first.value.byteLength === 0) {
    first = await reader.read();
  }
  if (first.done) return null;

  const head = first.value;
  return new ReadableStream<Uint8Array>({
    start: (controller) => controller.enqueue(head),
    pull: async (controller) => {
      const { done, value } = await reader.read();
      if (done) controller.close();
      else controller.enqueue(value);
    },
    cancel: (reason) => reader.cancel(reason),
  });
};
