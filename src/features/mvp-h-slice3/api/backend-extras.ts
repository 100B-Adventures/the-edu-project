import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import { z } from 'zod';

/**
 * 백엔드 04408f2 에서 늘어난 읽기 API. 아직 dev 에 없을 수 있어(V115·V116 미적용)
 * 404·빈 응답·모양 어긋남은 모두 빈 목록으로 흘려 화면이 깨지지 않게 한다.
 */
const anyValue = z.unknown();

export type HomeReview = {
  id: number;
  authorLabel: string;
  gradeLabel: string;
  body: string;
  example: boolean;
};
export type LessonRequestRow = {
  id: number;
  studentName: string;
  message: string;
  preferredTime: string | null;
  status: string;
};
export type LevelTestRow = {
  id: number;
  takenAt: string;
  status: string;
  ready: boolean;
  resultCode: string | null;
  summary: string | null;
  expectedGrade: number | null;
  targetGrade: number | null;
};

const rows = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value)
    ? value.filter(
        (row): row is Record<string, unknown> =>
          typeof row === 'object' && row !== null
      )
    : [];
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const num = (v: unknown) => (typeof v === 'number' ? v : null);

export const parseHomeReviews = (value: unknown): HomeReview[] =>
  rows(value)
    .filter((r) => typeof r.id === 'number' && str(r.body) !== '')
    .map((r) => ({
      id: r.id as number,
      authorLabel: str(r.authorLabel),
      gradeLabel: str(r.gradeLabel),
      body: str(r.body),
      example: r.example === true,
    }));

export const parseLessonRequests = (value: unknown): LessonRequestRow[] =>
  rows(value)
    .filter((r) => typeof r.id === 'number')
    .map((r) => ({
      id: r.id as number,
      studentName: str(r.studentName),
      message: str(r.message),
      preferredTime:
        typeof r.preferredTime === 'string' ? r.preferredTime : null,
      status: str(r.status),
    }));

export const parseLevelTests = (value: unknown): LevelTestRow[] =>
  rows(value)
    .filter((r) => typeof r.id === 'number')
    .map((r) => ({
      id: r.id as number,
      takenAt: str(r.takenAt),
      status: str(r.status),
      ready: r.ready === true,
      resultCode: typeof r.resultCode === 'string' ? r.resultCode : null,
      summary: typeof r.summary === 'string' ? r.summary : null,
      expectedGrade: num(r.expectedGrade),
      targetGrade: num(r.targetGrade),
    }));

const safe = async <T>(
  load: () => Promise<unknown>,
  parse: (v: unknown) => T[]
): Promise<T[]> => {
  try {
    return parse(await load());
  } catch {
    return [];
  }
};

export const backendExtras = {
  homeReviews: (limit = 2) =>
    safe(
      async () =>
        unwrapEnvelope(
          await api.public.get(`/public/reviews?limit=${limit}`),
          anyValue
        ),
      parseHomeReviews
    ),
  teacherLessonRequests: () =>
    safe(
      async () =>
        unwrapEnvelope(
          await api.private.get('/teacher/lesson-requests?status=PENDING'),
          anyValue
        ),
      parseLessonRequests
    ),
  myLevelTests: () =>
    safe(
      async () =>
        unwrapEnvelope(await api.private.get('/student/level-tests'), anyValue),
      parseLevelTests
    ),
};
