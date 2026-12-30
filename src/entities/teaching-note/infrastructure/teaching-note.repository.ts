import type {
  AttachProblemPayload,
  LessonInfoPayload,
} from '@/entities/teaching-note/types';
import { api } from '@/shared/api';
import type { PresignBatchResponse } from '@/shared/components/editor';
import { unwrapEnvelope } from '@/shared/lib/api-utils';

import { dto, payload } from './teaching-note.dto';

/** GET /api/student/study-rooms/{id}/lesson-info (api-contract §1.15) */
const getLessonInfo = async (studyRoomId: number) => {
  const response = await api.private.get(
    `/student/study-rooms/${studyRoomId}/lesson-info`
  );
  return unwrapEnvelope(response, dto.lessonInfo);
};

/** GET /api/teacher/study-rooms/{id}/lesson-info (백엔드 4차). 선생님이 저장해 둔 값을 불러온다. */
const getTeacherLessonInfo = async (
  studyRoomId: number,
  studentId?: number
) => {
  // studentId 를 주면 그 학생의 메모까지 받는다(D-129, 교차 리뷰 P1-11). 응답의 myMemo 가 그 학생의 메모다.
  const response = await api.private.get(
    `/teacher/study-rooms/${studyRoomId}/lesson-info`,
    studentId === undefined ? undefined : { params: { studentId } }
  );
  return unwrapEnvelope(response, dto.lessonInfo);
};

/** GET /api/{teacher|student}/teaching-notes/{id}/problems (백엔드 4차). 수업노트에 붙은 같이 푼 문제. */
const getNoteProblems = async (
  role: 'student' | 'teacher',
  teachingNoteId: number
) => {
  const response = await api.private.get(
    `/${role}/teaching-notes/${teachingNoteId}/problems`
  );
  return unwrapEnvelope(response, dto.noteProblems);
};

/** PUT /api/student/study-rooms/{id}/lesson-info/memo (§1.15) */
const saveMemo = async (studyRoomId: number, body: string) => {
  const response = await api.private.put(
    `/student/study-rooms/${studyRoomId}/lesson-info/memo`,
    { body }
  );
  return unwrapEnvelope(response, dto.memoSaved);
};

/** PUT /api/teacher/study-rooms/{id}/lesson-info (§1.15) */
const saveLessonInfo = async (
  studyRoomId: number,
  input: LessonInfoPayload
) => {
  const body = payload.lessonInfoRequest.parse(input);
  const response = await api.private.put(
    `/teacher/study-rooms/${studyRoomId}/lesson-info`,
    body
  );
  return unwrapEnvelope(response, dto.memoSaved);
};

/** POST /api/teacher/teaching-notes/{id}/problems (§1.14). solvedTogether 이면 학생 전원 N회독 자동 등록. */
const attachProblem = async (
  teachingNoteId: number,
  input: AttachProblemPayload
) => {
  const body = payload.attachProblemRequest.parse(input);
  const response = await api.private.post(
    `/teacher/teaching-notes/${teachingNoteId}/problems`,
    body
  );
  return unwrapEnvelope(response, dto.attachProblem);
};

/** POST /api/teacher/teaching-notes/{id}/share-links (§1.14) */
const createShareLink = async (
  teachingNoteId: number,
  expiresInDays?: number
) => {
  const response = await api.private.post(
    `/teacher/teaching-notes/${teachingNoteId}/share-links`,
    expiresInDays ? { expiresInDays } : {}
  );
  return unwrapEnvelope(response, dto.shareLink);
};

/** POST /api/student/teaching-notes/{id}/share-links : 학생은 기간을 고르지 않는다. */
const createStudentShareLink = async (teachingNoteId: number) => {
  const response = await api.private.post(
    `/student/teaching-notes/${teachingNoteId}/share-links`,
    {}
  );
  return unwrapEnvelope(response, dto.shareLink);
};

/** DELETE /api/teacher/teaching-notes/{id}/share-links/{token} (§1.14) */
const revokeShareLink = async (teachingNoteId: number, token: string) => {
  await api.private.delete(
    `/teacher/teaching-notes/${teachingNoteId}/share-links/${token}`
  );
};

/** GET /api/teacher/students/{id}/review-summary (§1.17) */
const getStudentReviewSummary = async (studentId: number) => {
  const response = await api.private.get(
    `/teacher/students/${studentId}/review-summary`
  );
  return unwrapEnvelope(response, dto.studentReviewSummary);
};

/** GET /api/public/teaching-note-shares/{token} (§1.14). 비로그인 메타만. */
const getShareMeta = async (token: string) => {
  const response = await api.public.get(
    `/public/teaching-note-shares/${token}`
  );
  return unwrapEnvelope(response, dto.shareMeta);
};

/** GET /api/common/teaching-note-shares/{token}. 그 방의 선생님·승인된 학생이면 방·노트 id, 아니면 404. */
const resolveShare = async (token: string) => {
  const response = await api.private.get(
    `/common/teaching-note-shares/${token}`
  );
  return unwrapEnvelope(response, dto.shareResolve);
};

/** POST /api/student/study-rooms/{id}/weekly-question (§1.17). 무료 방은 한 주에 한 번. */
const askWeeklyQuestion = async (
  studyRoomId: number,
  input: { title: string; content: string }
) => {
  const response = await api.private.post(
    `/student/study-rooms/${studyRoomId}/weekly-question`,
    { title: input.title, content: input.content, mediaIds: [] }
  );
  return unwrapEnvelope(response, dto.weeklyQuestion);
};

/**
 * 판서 사진을 올려 수업노트 한 건으로 만든다(시안 t-lesson.html:171 "판서 사진 올리기").
 * presign-batch(PENDING_ATTACHMENT) → R2 PUT → POST /teacher/teaching-notes(본문 이미지 노드 + mediaIds).
 * 새 백엔드 API 는 쓰지 않는다: 수업노트 작성 화면이 쓰는 것과 같다.
 */
const createBoardPhotoNote = async (input: {
  studyRoomId: number;
  files: File[];
}) => {
  const presign = await api.private.post<PresignBatchResponse>(
    '/common/media/presign-batch',
    {
      mediaAssetList: input.files.map((file) => ({
        fileName: file.name,
        contentType: file.type || 'image/jpeg',
        sizeBytes: file.size,
        targetType: 'PENDING_ATTACHMENT',
      })),
    }
  );
  const items = presign.data.mediaAssetList;
  if (items.length !== input.files.length)
    throw new Error('사진 업로드 주소를 받지 못했어요.');
  await Promise.all(
    items.map(async (item, index) => {
      const response = await fetch(item.uploadUrl, {
        method: 'PUT',
        headers: item.headers,
        body: input.files[index],
      });
      if (!response.ok) throw new Error('사진 업로드에 실패했어요.');
    })
  );
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  const content = {
    type: 'doc',
    content: [
      ...items.map((item) => ({
        type: 'image',
        attrs: { src: `media://${item.mediaId}` },
      })),
      { type: 'paragraph' },
    ],
  };
  await api.private.post('/teacher/teaching-notes', {
    studyRoomId: input.studyRoomId,
    title: `${now.getMonth() + 1}/${now.getDate()} 판서 ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`,
    content: JSON.stringify(content),
    visibility: 'STUDY_ROOM_STUDENTS_ONLY',
    // 수업 날짜는 기기의 오늘 0시. 서버는 시간대를 바꾸지 않고 읽는다.
    taughtAt: `${now.toLocaleDateString('sv-SE')}T00:00:00.000Z`,
    mediaIds: items.map((item) => item.mediaId),
  });
  return { mediaIds: items.map((item) => item.mediaId) };
};

export const teachingNoteRepository = {
  createBoardPhotoNote,
  askWeeklyQuestion,
  getLessonInfo,
  getTeacherLessonInfo,
  getNoteProblems,
  saveMemo,
  saveLessonInfo,
  attachProblem,
  createShareLink,
  createStudentShareLink,
  revokeShareLink,
  getStudentReviewSummary,
  getShareMeta,
  resolveShare,
};
