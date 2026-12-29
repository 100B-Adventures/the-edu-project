/**
 * 가르치는 사람의 공개 표기(결정 D-138, 회장 12-23 "르네(Rene T)만"·"13년 400명 이상").
 * 화면·제목·설명·대체 글·주소는 여기 값만 쓴다. 사업자 표기(꼬리말·약관의 대표자명)는 별개다.
 */
export const TEACHER = {
  name: '르네(Rene T)',
  honorific: '르네(Rene T) 선생님',
  years: '13년',
  students: '400명 이상',
  career: '13년 400명 이상',
  slug: 'rene-t',
  /** 예전 공개 주소. 301 로만 남긴다. */
  legacySlug: 'jo-sungjin',
  /** 서버 회원 자료의 이름. 조회와 치환에만 쓰고 화면에는 내지 않는다. */
  memberName: '조성진',
} as const;

/** 서버가 내려 준 이름·소개를 공개 화면에 낼 때 거친다. 자료는 고치지 않는다. */
export const toPublicTeacherText = (text: string): string =>
  text?.replaceAll(TEACHER.memberName, TEACHER.name);
