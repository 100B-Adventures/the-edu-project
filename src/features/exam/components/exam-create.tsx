'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import type { QuestionBankItem, QuestionBankParams } from '@/entities/exam';
import { SUBJECT_TO_KOREAN } from '@/entities/study-room-preview';
import { useTeacherDashboardStudyRoomListQuery } from '@/features/dashboard/hooks/use-teacher-dashboard-query';
import { uniqueRooms } from '@/features/dashboard/model/count-rooms';
import {
  useAssignExam,
  useCreateExam,
} from '@/features/exam/hooks/use-exam-mutation';
import { useQuestionBankQuery } from '@/features/exam/hooks/use-exam-query';
import { ExamWizardLayout } from '@/layout';
import { Select } from '@/shared/components/ui';
import { Button as UnstyledButton } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';
import { isAxiosError } from 'axios';

import type { QuestionBankGrade } from '../lib/question-bank-grade';
import { ExamRoomNotice } from './exam-room-notice';
import { QuestionBankPicker } from './question-bank-picker';
import { TreeNodePicker } from './tree-node-picker';

type ExamCreateProps = {
  className?: string;
  initialStudyRoomId?: number;
};
type QuestionBankSubject = NonNullable<QuestionBankParams['subject']>;

const SUBJECT_OPTIONS = Object.entries(SUBJECT_TO_KOREAN) as Array<
  [QuestionBankSubject, string]
>;

export const ExamCreate = ({
  className,
  initialStudyRoomId,
}: ExamCreateProps) => {
  const roomsQuery = useTeacherDashboardStudyRoomListQuery();
  const createExam = useCreateExam();
  const assignExam = useAssignExam();
  const [studyRoomId, setStudyRoomId] = useState<number | null>(null);
  const [treeNodeIds, setTreeNodeIds] = useState<number[]>([]);
  const [subject, setSubject] = useState<QuestionBankSubject>('MATH');
  const [grade, setGrade] = useState<QuestionBankGrade>('HIGH_2');
  const [difficulty, setDifficulty] = useState<
    'LOW' | 'MID' | 'HIGH' | undefined
  >('MID');
  const [selected, setSelected] = useState<QuestionBankItem[]>([]);
  const [startedAt] = useState(() => Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [draftMessage, setDraftMessage] = useState<string | null>(null);
  const pdfMethodRef = useRef<HTMLDivElement>(null);
  // 배정에 실패해 다시 낼 때 같은 내용이면 이미 만든 시험을 쓴다(누를 때마다 시험이 쌓이지 않게).
  const createdExamRef = useRef<{ key: string; examId: number } | null>(null);

  // 종료한 수업은 서버가 배정을 거절하므로 고를 수 없게 뺀다.
  const rooms = useMemo(
    () =>
      uniqueRooms(roomsQuery.data ?? []).filter(
        (room) => room.enrollmentStatus !== 'CLOSED'
      ),
    [roomsQuery.data]
  );

  useEffect(() => {
    // 주소로 받은 수업이 없으면 다른 수업을 대신 고르지 않는다(엉뚱한 학생에게 배정된다).
    // 한 번 고른 뒤에는 목록에서 빠져도 다른 수업으로 바꾸지 않는다.
    if (studyRoomId !== null) return;
    const room =
      initialStudyRoomId === undefined
        ? rooms[0]
        : rooms.find((item) => item.id === initialStudyRoomId);
    if (room) setStudyRoomId(room.id);
  }, [initialStudyRoomId, rooms, studyRoomId]);

  // 문항 목록과 같은 조건이라 같은 조회를 함께 쓴다.
  const questionTotal = useQuestionBankQuery({
    subject,
    grade,
    treeNodeIds,
    difficulty,
    excludeChallengeIds: [],
    page: 0,
    size: 20,
  }).data?.totalElements;

  useEffect(() => {
    const timerId = window.setInterval(() => {
      setElapsedSeconds(
        Math.max(0, Math.floor((Date.now() - startedAt) / 1000))
      );
    }, 1000);
    return () => window.clearInterval(timerId);
  }, [startedAt]);

  const selectedRoom = rooms.find((room) => room.id === studyRoomId);
  const subjectText = `과목 ${SUBJECT_TO_KOREAN[subject]}`;
  const gradeText = grade === 'HIGH_1' ? '고1' : '고2';
  const difficultyText = `난이도 ${{ LOW: '하', MID: '중', HIGH: '상', ALL: '전체' }[difficulty ?? 'ALL']}`;
  const elapsed = `${Math.floor(elapsedSeconds / 60)}분 ${elapsedSeconds % 60}초`;
  const isPending = createExam.isPending || assignExam.isPending;
  const hasPublishError = message?.startsWith('시험이 저장되지') ?? false;

  const toggleQuestion = (question: QuestionBankItem) => {
    setMessage(null);
    setDraftMessage(null);
    setSelected((current) =>
      current.some((item) => item.challengeId === question.challengeId)
        ? current.filter((item) => item.challengeId !== question.challengeId)
        : [...current, question]
    );
  };

  const keepDraft = () => {
    setDraftMessage(
      `담은 문항 ${selected.length}개를 이 화면에 임시 보관했습니다.`
    );
  };

  const handlePublish = async () => {
    setMessage(null);
    if (!selectedRoom || selected.length === 0) {
      setMessage('문항을 1개 이상 담아야 낼 수 있어요');
      return;
    }
    try {
      const titleUnit =
        selected[0]?.treeNodePath.split(' > ').at(-1) ??
        SUBJECT_TO_KOREAN[subject];
      const payload = {
        title: `${titleUnit} 집중 시험`,
        subject,
        examType: 'NATIONAL' as const,
        examTreeNodeIds: treeNodeIds,
        questions: selected.map((question, index) => ({
          questionNo: index + 1,
          challengeId: question.challengeId,
        })),
      };
      const key = JSON.stringify(payload);
      if (createdExamRef.current?.key !== key) {
        const { examId } = await createExam.mutateAsync(payload);
        createdExamRef.current = { key, examId };
      }
      const assigned = await assignExam.mutateAsync({
        examId: createdExamRef.current.examId,
        input: {
          studyRoomId: selectedRoom.id,
          excludedStudentIds: [],
          studentIds: [],
          periodStart: new Date().toISOString(),
          periodEnd: null,
        },
      });
      // 배정은 됐는데 응답을 못 받아 다시 낸 경우, 서버는 이미 배정된 학생을 건너뛴다.
      setMessage(
        assigned.assignedStudentCount === 0 && assigned.skippedStudentCount > 0
          ? '이미 배정된 시험이에요'
          : `${assigned.assignedStudentCount}명에게 시험을 배정했습니다.`
      );
      setSelected([]);
      createdExamRef.current = null;
    } catch (error) {
      if (
        isAxiosError(error) &&
        error.response?.data?.code === 'EXAM_EMPTY_STUDY_ROOM'
      ) {
        setMessage(
          '수업 중인 학생이 없어요. 학생이 있는 수업을 골라 다시 내 주세요.'
        );
        return;
      }
      setMessage(
        '시험이 저장되지 않았어요. 담은 문항은 그대로 있습니다. 다시 내기를 누르면 같은 문항 그대로 올라갑니다.'
      );
    }
  };

  return (
    <section
      className={cn('border-gray-3 rounded-xl border bg-white p-5', className)}
      data-testid="teacher-exam-card"
    >
      <div className="mb-3 flex flex-wrap items-baseline gap-2">
        <h2 className="text-gray-12 text-xl font-extrabold">시험 열기</h2>
        <span className="text-gray-8 text-xs">
          정답을 치지 않습니다. 단원 번호를 고르지 않습니다.
        </span>
      </div>

      {!hasPublishError && (
        <>
          <div className="border-gray-2 bg-gray-1 text-gray-8 mb-4 flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold">
            <span className="text-orange-7">✓ 수업 고르기</span>
            <span>›</span>
            <span className="text-orange-7">✓ 문항 고르기</span>
            <span>›</span>
            <span className="bg-orange-7 rounded-full px-3 py-1 text-white">
              3 담은 문항 확인
            </span>
            <span className="ml-auto">여기까지 {elapsed} 걸렸습니다</span>
          </div>

          <div className="mb-4 grid gap-2 md:grid-cols-3">
            <div className="border-orange-7 bg-gray-2 rounded-lg border-2 p-3">
              <p className="text-orange-11 text-sm font-extrabold">
                문제은행에서 고르기
              </p>
              <p className="text-gray-8 mt-1 text-xs">
                정답과 단원이 따라옵니다 · 2~3분
              </p>
            </div>
            <div
              ref={pdfMethodRef}
              tabIndex={-1}
              data-testid="teacher-exam-pdf-method"
              className="border-gray-3 focus:border-orange-7 focus:ring-orange-3 rounded-lg border p-3 focus:ring-2 focus:outline-none"
            >
              <p className="text-gray-11 text-sm font-extrabold">
                게시된 시험 복제
              </p>
              <p className="text-gray-8 mt-1 text-xs">
                관리자가 올린 시험을 내 것으로 · 1분
              </p>
            </div>
            <div className="border-gray-3 rounded-lg border p-3">
              <p className="text-gray-11 text-sm font-extrabold">PDF 올리기</p>
              <p className="text-gray-8 mt-1 text-xs">
                정답을 직접 입력해야 합니다 · 10분 이상
              </p>
            </div>
          </div>
        </>
      )}

      {hasPublishError && (
        <div
          className="border-system-warning bg-system-warning-alt text-system-warning-text mb-4 rounded-lg border p-4 text-xs leading-6"
          role="alert"
          data-testid="exam-create-error"
        >
          <b className="block text-sm">시험이 저장되지 않았어요</b>
          {message?.replace('시험이 저장되지 않았어요. ', '')}
          <div className="mt-3 flex flex-wrap gap-2">
            <UnstyledButton
              variant="unstyled"
              size="none"
              type="button"
              className="border-system-warning text-system-warning-text min-h-11 rounded-lg border bg-white px-3.5 text-xs font-extrabold"
              disabled={isPending}
              onClick={() => void handlePublish()}
            >
              다시 내기
            </UnstyledButton>
            <UnstyledButton
              variant="unstyled"
              size="none"
              type="button"
              className="border-system-warning text-system-warning-text min-h-11 rounded-lg border bg-white px-3.5 text-xs font-extrabold"
              onClick={keepDraft}
            >
              임시 보관함에 넣어두기
            </UnstyledButton>
          </div>
          {draftMessage && (
            <p
              className="mt-2 font-bold"
              role="status"
            >
              {draftMessage}
            </p>
          )}
        </div>
      )}

      {hasPublishError ? (
        <ExamWizardLayout>
          <div className="border-gray-3 rounded-xl border p-4">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h3 className="text-gray-12 text-sm font-extrabold">
                담은 문항 {selected.length}개
              </h3>
              <span className="text-gray-8 text-xs">그대로 남아 있습니다</span>
            </div>
            {selected.slice(0, 3).map((question, index) => (
              <div
                key={question.challengeId}
                className="border-gray-4 bg-gray-2 grid grid-cols-[36px_1fr_auto] items-center gap-3 border-b py-3 last:border-b-0"
              >
                <span className="text-gray-10 text-center text-xs font-extrabold tabular-nums">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="text-gray-12 text-coach min-w-0 leading-5 font-semibold">
                  {question.questionText ?? question.title}
                  <small className="text-gray-8 text-ui-choice mt-1 block truncate font-normal">
                    {question.treeNodePath}
                  </small>
                </span>
                <span className="border-orange-9 bg-orange-9 rounded-md border px-3 py-2 text-xs font-bold text-white">
                  담김
                </span>
              </div>
            ))}
            <p className="text-gray-8 mt-3 text-xs">
              나머지 {Math.max(0, selected.length - 3)}문항도 유지됩니다.
              처음부터 다시 고르지 않아도 됩니다.
            </p>
          </div>
          <aside className="border-orange-4 bg-gray-2 h-fit rounded-xl border p-4">
            <p className="text-orange-11 text-xs font-extrabold">담은 문항</p>
            <p className="text-orange-7 mt-1 text-4xl font-black tabular-nums">
              {selected.length}
              <em className="ml-1 text-xs font-bold not-italic">문항</em>
            </p>
            <div className="border-orange-4 text-gray-10 mt-3 rounded-lg border bg-white p-3 text-xs leading-6">
              <b>자동으로 채워진 것</b>
              <br />
              정답{' '}
              <span className="text-system-success font-extrabold">
                {selected.length} / {selected.length}
              </span>{' '}
              · 단원{' '}
              <span className="text-system-success font-extrabold">
                {selected.filter((item) => item.treeNodeId).length} /{' '}
                {selected.length}
              </span>
            </div>
            <UnstyledButton
              variant="unstyled"
              size="none"
              type="button"
              className="border-orange-10 bg-orange-7 mt-4 w-full rounded-lg border px-4 py-3 text-sm font-extrabold text-white"
              disabled={isPending}
              onClick={() => void handlePublish()}
            >
              다시 내기
            </UnstyledButton>
          </aside>
        </ExamWizardLayout>
      ) : (
        <ExamWizardLayout>
          <div className="border-gray-3 rounded-xl border p-4">
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <h3 className="text-gray-12 text-sm font-extrabold">
                문항 고르기
              </h3>
              {questionTotal !== undefined && (
                <span className="text-gray-8 text-xs">
                  지금 고른 조건 {questionTotal}문항
                </span>
              )}
            </div>
            <div className="relative mb-3 flex flex-wrap gap-2">
              <Select
                value={subject}
                onValueChange={(value) => {
                  setSubject(value as QuestionBankSubject);
                  setTreeNodeIds([]);
                  setSelected([]);
                }}
              >
                <Select.Trigger
                  className="h-9 w-auto pr-12 pl-4 text-xs"
                  data-testid="exam-subject-filter"
                  aria-label={`${subjectText} 필터`}
                  display={subjectText}
                />
                <Select.Content>
                  {SUBJECT_OPTIONS.map(([value, label]) => (
                    <Select.Option
                      key={value}
                      value={value}
                    >
                      {label}
                    </Select.Option>
                  ))}
                </Select.Content>
              </Select>
              <Select
                value={grade}
                onValueChange={(value) => {
                  setGrade(value as QuestionBankGrade);
                  setTreeNodeIds([]);
                  setSelected([]);
                }}
              >
                <Select.Trigger
                  className="h-9 w-auto pr-12 pl-4 text-xs"
                  data-testid="exam-grade-filter"
                  aria-label={`${gradeText} 학년 필터`}
                  display={gradeText}
                />
                <Select.Content>
                  <Select.Option value="HIGH_1">고1</Select.Option>
                  <Select.Option value="HIGH_2">고2</Select.Option>
                </Select.Content>
              </Select>
              <TreeNodePicker
                value={treeNodeIds}
                grade={grade}
                onChange={setTreeNodeIds}
              />
              <Select
                value={difficulty ?? 'ALL'}
                onValueChange={(value) =>
                  setDifficulty(
                    value === 'ALL'
                      ? undefined
                      : (value as 'LOW' | 'MID' | 'HIGH')
                  )
                }
              >
                <Select.Trigger
                  className="h-9 w-auto pr-12 pl-4 text-xs"
                  data-testid="exam-difficulty-filter"
                  aria-label={`${difficultyText} 필터`}
                  display={difficultyText}
                />
                <Select.Content>
                  <Select.Option value="ALL">전체</Select.Option>
                  <Select.Option value="LOW">하</Select.Option>
                  <Select.Option value="MID">중</Select.Option>
                  <Select.Option value="HIGH">상</Select.Option>
                </Select.Content>
              </Select>
            </div>
            <QuestionBankPicker
              subject={subject}
              grade={grade}
              treeNodeIds={treeNodeIds}
              difficulty={difficulty}
              selected={selected}
              onToggle={toggleQuestion}
              onClearDifficulty={() => setDifficulty(undefined)}
              onChoosePdfPath={() => {
                pdfMethodRef.current?.scrollIntoView({
                  behavior: 'smooth',
                  block: 'center',
                });
                pdfMethodRef.current?.focus();
              }}
            />
          </div>

          <aside className="border-orange-4 bg-gray-2 h-fit rounded-xl border p-4 lg:sticky lg:top-4">
            <p className="text-orange-11 text-xs font-extrabold">담은 문항</p>
            <p className="text-orange-7 mt-1 text-4xl font-black tabular-nums">
              {selected.length}
              <em className="ml-1 text-xs font-bold not-italic">문항</em>
            </p>
            <div className="border-orange-4 text-gray-10 mt-3 rounded-lg border bg-white p-3 text-xs leading-6">
              <b>자동으로 채워진 것</b>
              <br />
              정답{' '}
              <span className="text-system-success font-extrabold">
                {selected.length} / {selected.length}
              </span>{' '}
              · 단원{' '}
              <span className="text-system-success font-extrabold">
                {selected.filter((item) => item.treeNodeId).length} /{' '}
                {selected.length}
              </span>{' '}
              · 배점{' '}
              <span className="text-system-success font-extrabold">
                {selected.length} / {selected.length}
              </span>
            </div>
            <div className="border-system-success bg-system-success-alt text-system-success mt-2 rounded-lg border p-3 text-xs font-bold">
              이 화면에서 타이핑한 횟수 <b>0회</b>
            </div>
            <div className="mt-4">
              <p className="text-orange-11 mb-2 text-xs font-extrabold">
                어느 수업에 낼까요
              </p>
              <Select
                value={selectedRoom ? String(selectedRoom.id) : ''}
                // 고른 항목이 목록에서 빠지면 빈 값이 올 수 있어 거른다.
                onValueChange={(value) =>
                  value && setStudyRoomId(Number(value))
                }
              >
                <Select.Trigger
                  className="min-h-14 w-full bg-white text-left"
                  data-testid="teacher-exam-room"
                  aria-label="시험을 배정할 수업"
                  placeholder="수업 고르기"
                >
                  {selectedRoom?.name ?? '수업 고르기'}
                </Select.Trigger>
                <Select.Content>
                  {rooms.map((room) => (
                    <Select.Option
                      key={room.id}
                      value={String(room.id)}
                      wrap
                    >
                      {room.name}
                    </Select.Option>
                  ))}
                </Select.Content>
              </Select>
              <ExamRoomNotice
                allRooms={roomsQuery.data}
                openCount={rooms.length}
                wantedId={studyRoomId ?? initialStudyRoomId}
                selectedId={selectedRoom?.id}
                initialId={initialStudyRoomId}
                isError={roomsQuery.isError}
                onRetry={() => void roomsQuery.refetch()}
              />
            </div>
            <UnstyledButton
              variant="unstyled"
              size="none"
              type="button"
              className="border-orange-10 bg-orange-7 disabled:border-gray-3 disabled:bg-gray-3 disabled:text-gray-8 mt-4 w-full cursor-pointer rounded-lg border px-4 py-3 text-sm font-extrabold text-white disabled:cursor-not-allowed"
              disabled={isPending || !selectedRoom || selected.length === 0}
              onClick={() => void handlePublish()}
              data-testid="teacher-exam-assign-button"
            >
              {isPending ? '시험을 내는 중입니다' : '시험 내기'}
            </UnstyledButton>
            <p className="text-gray-8 text-ui-choice mt-2 text-center">
              내면 그 학생 응시장에 <b>우리 수업</b> 배지로 바로 뜹니다
            </p>
            {message && !hasPublishError && (
              <p
                className="text-gray-10 mt-3 text-center text-xs font-bold"
                role="status"
              >
                {message}
              </p>
            )}
          </aside>
        </ExamWizardLayout>
      )}
    </section>
  );
};
