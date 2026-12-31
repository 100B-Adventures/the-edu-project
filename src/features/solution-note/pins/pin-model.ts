import type { SolutionPin } from '@/entities/solution-note';

/** 이 거리(px) 안에 겹치는 표식은 옆으로 비켜 선다(정의서 day.solnote v3.1.11 K5). */
const CROWD_PX = 32;
const SPREAD_PX = 44;

export type Box = { left: number; top: number; width: number; height: number };

/** 그림 위에 보이는 핀: 선생님 핀과 AI 핀. 학생 본인 핀은 표식이 없다(개념노트와 같다). */
export const shownPins = (pins: readonly SolutionPin[] | undefined) =>
  (pins ?? [])
    .filter((pin) => pin.authorKind !== 'STUDENT' && pin.status !== 'HIDDEN')
    .sort((a, b) => a.id - b.id);

/**
 * 선생님 핀 번호. 서버가 거둔 핀까지 세어 준 번호를 쓰고, 없으면(옛 응답) 받은 핀을 순서대로 센다.
 * AI 핀은 'AI' 라 번호를 쓰지 않는다. 넘기는 핀은 꽂은 순서(id)여야 한다.
 */
export const numberPins = (pins: readonly SolutionPin[]) => {
  const numbers = new Map<number, number>();
  pins
    .filter((pin) => pin.authorKind === 'TEACHER')
    .forEach((pin, index) => numbers.set(pin.id, pin.number ?? index + 1));
  return numbers;
};

export const pinCountLabel = (pins: readonly SolutionPin[]) => {
  const teacher = pins.filter((pin) => pin.authorKind === 'TEACHER').length;
  const ai = pins.filter((pin) => pin.authorKind === 'AI').length;
  return [teacher > 0 && `선생님 핀 ${teacher}`, ai > 0 && `AI 핀 ${ai}`]
    .filter(Boolean)
    .join(' · ');
};

/** 처음 열 핀: 아직 안 고친 첫 핀, 없으면 첫 핀. */
export const firstOpenPin = (pins: readonly SolutionPin[]) =>
  pins.find((pin) => pin.status === 'OPEN') ?? pins[0];

/**
 * 화면에 세울 자리(상자 안 0~1). 저장 좌표는 그대로 두고, 먼저 선 표식과 32px 안에 겹치면 44px 씩 옆으로 비킨다.
 * 오른쪽 끝에 닿으면 왼쪽으로 비킨다.
 */
export const spreadPins = (
  pins: readonly SolutionPin[],
  box: { width: number; height: number }
) => {
  const placed: { x: number; y: number }[] = [];
  return pins.map((pin) => {
    const px = pin.x * box.width;
    const py = pin.y * box.height;
    const crowd = placed.filter(
      (other) => Math.hypot(other.x - px, other.y - py) < CROWD_PX
    ).length;
    placed.push({ x: px, y: py });
    const direction = px + crowd * SPREAD_PX > box.width - 16 ? -1 : 1;
    const x =
      box.width > 0 ? (px + crowd * SPREAD_PX * direction) / box.width : pin.x;
    return { pin, x, y: pin.y };
  });
};
