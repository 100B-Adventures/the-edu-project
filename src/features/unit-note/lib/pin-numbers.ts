type NumberedPin = { id: number; authorKind: string };

/** 시안 note-view 의 번호 표식: 선생님 핀만 단 순서대로 1부터. AI 핀은 번호 없이 'AI', 학생 본인 핀은 그림 위 표식이 없어 번호도 없다. */
export const pinNumbers = (
  pins: readonly NumberedPin[]
): Map<number, number> => {
  const numbers = new Map<number, number>();
  [...pins]
    .filter((pin) => pin.authorKind === 'TEACHER')
    .sort((a, b) => a.id - b.id)
    .forEach((pin, index) => numbers.set(pin.id, index + 1));
  return numbers;
};

/** 머리 칩 '선생님 핀 N' 용 개수. AI 핀이 0 이면 AI 칸은 만들지 않는다(지어내지 않음). */
export const pinCounts = (pins: readonly NumberedPin[]) => ({
  teacher: pins.filter((pin) => pin.authorKind === 'TEACHER').length,
  ai: pins.filter((pin) => pin.authorKind === 'AI').length,
});
