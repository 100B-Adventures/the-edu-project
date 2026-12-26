/** 진도 상태 → 진행 막대 칸 수(%). 시청 위치 데이터가 없어 '다 봤어요' 만 꽉 채우고 그 밖은 막대를 그리지 않는다(가짜 진도 금지). */
export const progressPercent = (status: string): number =>
  status === 'COMPLETED' ? 100 : 0;

/** 상태 문구(퍼센트 없음). */
export const progressLabel = (status: string): string => {
  if (status === 'COMPLETED') return '다 봤어요';
  if (status === 'IN_PROGRESS') return '보는 중';
  return '아직 안 봤어요';
};

/** 2538 → "42:18". 길이를 모르면 빈 글자. */
export const formatDuration = (sec?: number | null): string => {
  if (sec == null || sec <= 0) return '';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
};

/**
 * 가장 최근에 올린 강의. 서버 목록은 강좌·순번 순이라 마지막 줄이 아니라 lessonId 가 가장 큰 것이다.
 * 과목(courseId)을 골랐으면 그 과목 안에서만 고른다('강의 관리' 가 가는 과목과 같다).
 */
export const pickLatestLecture = <
  T extends { lessonId: number; courseId: number },
>(
  lectures: readonly T[] | undefined,
  courseId?: number
): T | null =>
  lectures
    ?.filter((lecture) => !courseId || lecture.courseId === courseId)
    .reduce<T | null>(
      (latest, lecture) =>
        !latest || lecture.lessonId > latest.lessonId ? lecture : latest,
      null
    ) ?? null;
