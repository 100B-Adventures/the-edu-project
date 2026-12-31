import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import { OWN_NOTICE } from '@/shared/lib/is-globally-notified';
import type { AxiosRequestConfig } from 'axios';
import { z } from 'zod';

import { dto } from './solution-note.dto';

/** 선생님이 보는 학생 풀이(t.solnote). pngUrl 은 학생 풀이노트가 그리는 것과 같은 파일이다. */
const detail = z.object({
  solutionNoteId: z.number().int(),
  studentId: z.number().int(),
  studentName: z.string(),
  title: z.string(),
  question: z.object({
    number: z.number().nullable(),
    text: z.string().nullable(),
    imageUrl: z.string().nullable(),
    choices: z.array(z.string()).nullable(),
  }),
  submittedAnswer: z.string().nullable(),
  correct: z.boolean().nullable(),
  currentVersionNo: z.number().int(),
  submittedAt: z.string(),
  versions: z.array(
    z.object({
      versionNo: z.number().int(),
      createdAt: z.string(),
      pngUrl: z.string().nullable(),
      // 배포가 엇갈린 동안의 옛 서버는 아래 두 값을 주지 않는다.
      strokesUrl: z.string().nullable().optional(),
      pinCount: z.number().int(),
      /** 거둔 것까지 센 선생님 핀 수. 옛 서버 응답엔 없다. */
      teacherPinTotal: z.number().int().optional(),
    })
  ),
  paperPhotos: z
    .array(z.object({ mediaId: z.string(), url: z.string() }))
    .optional(),
});

export type TeacherSolution = z.infer<typeof detail>;

export type TeacherSolutionPinInput = {
  versionNo: number;
  x: number;
  y: number;
  body: string;
};

/** 실패는 화면이 그 자리에서 알린다. */
const QUIET = {
  ...OWN_NOTICE,
  suppressGlobalErrorToast: true,
} as AxiosRequestConfig;

const pinsPath = (noteId: number, versionNo: number) =>
  `/teacher/solution-notes/${noteId}/versions/${versionNo}/pins`;

const getDetail = async (studentId: number, noteId: number) => {
  const response = await api.private.get(
    `/teacher/students/${studentId}/solutions/${noteId}`,
    QUIET
  );
  return unwrapEnvelope(response, detail);
};

const getPins = async (noteId: number, versionNo: number) => {
  const response = await api.private.get(pinsPath(noteId, versionNo), QUIET);
  return unwrapEnvelope(response, dto.pins);
};

const addPin = async (noteId: number, input: TeacherSolutionPinInput) => {
  const response = await api.private.post(
    pinsPath(noteId, input.versionNo),
    input,
    QUIET
  );
  return unwrapEnvelope(response, dto.pins.element);
};

/** 내 핀 거두기(HIDDEN)와 다시 꽂기(OPEN). */
const updatePin = async (
  noteId: number,
  versionNo: number,
  pinId: number,
  status: 'OPEN' | 'HIDDEN'
) => {
  const response = await api.private.patch(
    `${pinsPath(noteId, versionNo)}/${pinId}`,
    { status },
    QUIET
  );
  return unwrapEnvelope(response, dto.pins.element);
};

export const teacherSolutionRepository = {
  getDetail,
  getPins,
  addPin,
  updatePin,
};
