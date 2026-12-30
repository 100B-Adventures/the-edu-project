import { TEACHER } from '@/shared/constants/teacher-brand';

/* ─────────────────────────────────────────────────────
 * 대표 멘토 — 정적 프로필 (frd-public-portal-v1 §4.4)
 *
 * `/teachers`는 대표 멘토 데이터가 백엔드 인물 도메인으로 아직
 * 결선되지 않았어도(P 상태) "가공 프로필 금지" 규칙 때문에 API를
 * 기다리지 않고 정적 상수로 렌더한다. 이름과 경력 숫자는
 * teacher-brand 상수만 쓴다(옛 숫자는 회장 12-23 로 폐기).
 * ────────────────────────────────────────────────────*/
export const MENTOR_PROFILE = {
  slug: TEACHER.slug,
  name: TEACHER.name,
  title: '오독공 대표 멘토',
  facts: [
    { value: TEACHER.years, label: '입시 수학 지도' },
    { value: TEACHER.students, label: '누적 지도' },
  ],
  criteria: [
    {
      title: '관리 과정 공개',
      description: '무엇을 왜 시키는지 매 단계 학생·학부모에게 보여줍니다.',
    },
    {
      title: '자력 풀이 원칙',
      description:
        '풀이량보다 스스로 푸는 비율을 먼저 봅니다. 대신 풀어주지 않습니다.',
    },
    {
      title: '끝까지 책임',
      description: '등급이 오를 때까지 관리 방식을 계속 조정합니다.',
    },
  ],
  /** 왜 한 명만 있나요? — v8:573 선별 각주 */
  whySoloNote: `오독공은 관리 인원을 늘리는 대신, ${TEACHER.honorific} 한 분의 관리 방식을 표준화하는 데 집중하고 있습니다. 지금은 이 방식을 검증하는 단계라, 신중하게 한 분씩 확장합니다.`,
} as const;
