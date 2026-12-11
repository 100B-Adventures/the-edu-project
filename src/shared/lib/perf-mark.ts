/**
 * 저장처럼 여러 단계가 이어지는 동작의 단계별 시간을 브라우저 성능 기록에 남긴다.
 * 이름 `<흐름>:<단계>` 로 mark 를 찍고, 흐름 시작(`<흐름>:start`)부터의 경과를 measure 로도 남긴다.
 * 읽는 법(QA·헤드리스): performance.getEntriesByType('measure').filter(e => e.name.startsWith('note-save:'))
 */
export const perfMark = (flow: string, step: string) => {
  try {
    if (typeof performance === 'undefined' || !performance.mark) return;
    const name = `${flow}:${step}`;
    performance.mark(name);
    if (step !== 'start') {
      performance.measure(`${name}+`, `${flow}:start`, name);
    }
  } catch {
    // 시작 mark 가 없거나 브라우저가 지원하지 않아도 저장 동작에는 영향이 없다.
  }
};
