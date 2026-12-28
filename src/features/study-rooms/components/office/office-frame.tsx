'use client';

import type { ReactNode } from 'react';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import {
  useNoticesQuery,
  useOfficeSummaryQuery,
  useRoomLecturesQuery,
} from '@/features/app-shell/hooks/use-shell-queries';
import { useSuppressNavSelection } from '@/features/app-shell/model/nav-selection';
import { useStudentDashboardStudyRoomListQuery } from '@/features/dashboard/hooks/use-student-dashboard-query';
import { useTeacherDashboardStudyRoomListQuery } from '@/features/dashboard/hooks/use-teacher-dashboard-query';
import { StudentQnaCards } from '@/features/qna/components/detail/teacher-qna-cards';
import { StudyroomSidebar } from '@/features/study-rooms/components/sidebar';
import { RoomCard } from '@/shared/components/room-card/room-card';
import { ScreenState } from '@/shared/components/screen-state';
import { Button } from '@/shared/components/ui/button';
import { Dialog } from '@/shared/components/ui/dialog';
import { SegmentedTabs } from '@/shared/components/ui/segmented-tabs';
import { PRIVATE } from '@/shared/constants';
import { cn } from '@/shared/lib';
import { routeSlot } from '@/shared/lib/route-slot';
import {
  CalendarCheck,
  Lock,
  Megaphone,
  MessageSquare,
  PlayCircle,
} from 'lucide-react';

import { pickLatestLecture } from './lecture-list-model';
import { MemberStrip, OFFICE_MEMBERS_ANCHOR } from './member-strip';
import { MY_TURN_ANCHORS, MyTurnStrip } from './my-turn-strip';
import { OfficeNoticeCard } from './office-notice-card';
import {
  roomKindLabel,
  roomMetaLine,
  roomPeriodProgress,
} from './office-summary-model';
import { OfficeTodayCard } from './office-today-card';
import { RoomPreviewButton } from './room-preview-button';
import { StudentRoomHero } from './student-room-hero';
import { SubjectChips, pickSubjects } from './subject-chips';
import { TeacherCreateActions } from './teacher-create-actions';
import { PRIMARY_ACTION, TeacherOpsStrip } from './teacher-ops-strip';
import { TodayLectureCard } from './today-lecture-card';
import { UpcomingHomework } from './upcoming-homework';
import { useUpcomingHomework } from './upcoming-homework-model';

type OfficeFrameProps = {
  studyRoomId: number;
  role: 'teacher' | 'student';
  /** 주소의 마지막 조각(note·homework·notice·qna·lesson). */
  segment: string;
  selectedGroupId: number | 'all';
  onSelectGroup: (id: number | 'all') => void;
  children: ReactNode;
};

// 보이는 크기는 시안 .risk span, 누르는 높이는 44px(mvp-h-shell.css .office-risk-chip).
const RISK_CHIP = 'office-risk-chip bg-orange-1 text-orange-11';

const TABS = [
  { id: 'note', label: '강의', path: 'note', Icon: PlayCircle },
  { id: 'homework', label: '과제', path: 'homework', Icon: CalendarCheck },
  { id: 'notice', label: '공지', path: 'notice', Icon: Megaphone },
  { id: 'qna', label: '질문', path: 'qna', Icon: MessageSquare },
] as const;

/** 학생이 보는 빈 공지 문구(화면 정의서 day.room E-ROOM-3). */
const STUDENT_NOTICE_EMPTY = {
  title: '아직 공지가 없어요',
  hint: '선생님이 올리면 알림으로 알려 드려요.',
};

/**
 * 교무실 틀(FDD §5.7). 머리 카드, 방 전환 칩(방이 둘 이상일 때), 탭 넷(주소로 가름), 본문.
 * 방 안 왼쪽 메뉴는 상시 열린 둘째 사이드바가 아니라 "방 관리" 서랍(구성원 줄 머리의 버튼)에 두고, 기능은 하나도 지우지 않는다.
 */
export const OfficeFrame = ({
  studyRoomId,
  role,
  segment,
  selectedGroupId,
  onSelectGroup,
  children,
}: OfficeFrameProps) => {
  const summaryQuery = useOfficeSummaryQuery(studyRoomId);
  const studentRooms = useStudentDashboardStudyRoomListQuery({
    enabled: role === 'student',
  });
  const teacherRooms = useTeacherDashboardStudyRoomListQuery({
    enabled: role === 'teacher',
  });
  // 선생님 대시보드 방 목록은 학생마다 한 줄씩 내려와 같은 방이 여러 번 온다. 칩은 방 하나에 하나.
  const rooms = Array.from(
    new Map(
      ((role === 'student' ? studentRooms.data : teacherRooms.data) ?? []).map(
        (room) => [room.id, room]
      )
    ).values()
  );
  const summary = summaryQuery.data;
  const forbidden =
    (summaryQuery.error as { response?: { status?: number } } | null)?.response
      ?.status === 403;
  useSuppressNavSelection(forbidden);
  const activeTab = segment === 'lesson' ? 'note' : segment;
  // 방 구성원으로 확인된 뒤에만 과제를 부른다(403 방지). 1:1 수업 화면은 자기 2단이 있어 오른쪽 칸을 얹지 않는다.
  const upcoming = useUpcomingHomework(studyRoomId, role, !!summary);
  const noticesQuery = useNoticesQuery(role, studyRoomId, !!summary);
  const latestNotice = noticesQuery.data?.[0];
  const noticeStatus = noticesQuery.isError
    ? 'error'
    : noticesQuery.isPending
      ? 'loading'
      : latestNotice
        ? 'ready'
        : 'empty';
  // 시안의 오른쪽 칸은 과제·공지의 정상/빈/로딩/오류 상태에서 같은 자리를 유지한다.
  const showAsideBase =
    segment !== 'lesson' &&
    !!summary &&
    !(role === 'student' && segment === 'note');
  // 시안 t-room.html(role=teacher)·화면 정의서 t.room: 선생님 교무실 첫 화면 = 머리 아래 두 열 카드 격자(왼쪽 강의 운영·과제 제출 현황·답해야 할 질문 | 오른쪽 공지·구성원).
  // 탭과 탭 본문은 그 아래에 그대로 둔다(기존 노트·과제·질문·구성원·설정 길을 지우지 않는다).
  const teacherOverview = role === 'teacher' && segment === 'note' && !!summary;
  const showAside = showAsideBase && !teacherOverview;
  const kindLabel = summary ? roomKindLabel(summary) : undefined;
  const metaLine = summary ? roomMetaLine(summary) : undefined;
  const pendingQuestions = summary?.pendingQuestionCount ?? 0;
  // 과목 칩: 네 탭 모두 같은 줄(시안 t-room.html `.sj` 는 탭과 무관하게 보인다). 강의가 있는 방에서만(같은 질의라 note 화면과 한 번만 부른다).
  const lecturesQuery = useRoomLecturesQuery(
    studyRoomId,
    segment !== 'lesson' && (summary?.recordedLectureCount ?? 0) > 0
  );
  const subjects = pickSubjects(lecturesQuery.data ?? []);
  const courseParam = Number(useSearchParams()?.get('course'));
  const selectedCourseId = subjects.some(
    (subject) => subject.courseId === courseParam
  )
    ? courseParam
    : undefined;

  // 선생님 화면은 3.1.9 t-room 처럼 구성원을 오른쪽 칸(공지 아래)에 둔다(7회차 QA 교무실 좌우 2단).
  const teacherSplit = role === 'teacher' && showAsideBase;
  // 시안 room-student(390): 머리 → 오늘 강의 → 다가오는 과제·공지 → 구성원. 탭과 본문은 그 아래에 둬 길을 잃지 않게 한다.
  const studentStack = role === 'student' && segment !== 'lesson';
  // PRD AC-89a: 학생 교무실은 탭 없이 강의·과제·공지·질문·구성원이 한 화면에 있다. 각 칸의 '전체 보기'가 기존 상세 쪽으로 간다(AC-80g).
  const studentOnePage = role === 'student';
  // 화면 정의서 day.room(v3.1.13): 학생 스터디룸 첫 화면 = 머리 카드(고리·내 차례) + 두 열(과제·질문·강의 | 공지·구성원).
  const studentOverview = role === 'student' && segment === 'note' && !!summary;
  const memberStrip =
    summary && segment !== 'lesson' ? (
      <MemberStrip
        studyRoomId={studyRoomId}
        role={role}
        teacherName={summary.teacherName}
        memberCounts={summary.memberCounts}
        enabled
        grid={studentOverview || teacherOverview}
        actions={
          <div className="gap-inline-gap flex items-center">
            {role === 'teacher' && (
              <RoomPreviewButton studyRoomId={studyRoomId} />
            )}
            <Dialog>
              <Dialog.Trigger asChild>
                <Button
                  variant="outlined"
                  size="compact"
                >
                  방 관리
                </Button>
              </Dialog.Trigger>
              <Dialog.Content className="p-card-pad w-120">
                <Dialog.Title className="font-headline2-heading">
                  방 관리
                </Dialog.Title>
                <StudyroomSidebar
                  studyRoomId={studyRoomId}
                  segment={segment}
                  selectedGroupId={selectedGroupId}
                  onSelectGroup={onSelectGroup}
                />
              </Dialog.Content>
            </Dialog>
          </div>
        }
      />
    ) : null;

  const chipRow = segment !== 'lesson' &&
    (rooms.length > 1 || subjects.length > 0) && (
      // 방 전환 칩과 과목 칩은 한 줄에 둔다(6회차 QA D6-14: 두 줄로 꺾여 보였다). 넘치면 줄 안에서 옆으로 민다.
      <div
        className={cn(
          'gap-content-gap flex items-center overflow-x-auto',
          studentStack && !studentOverview && 'max-shell:order-3'
        )}
        data-testid="chip-row"
      >
        {rooms.length > 1 && (
          <div
            className="gap-content-gap flex shrink-0"
            data-testid="room-switch-chips"
          >
            {rooms.map((room) => (
              <RoomCard
                key={room.id}
                variant="chip"
                name={room.name}
                href={PRIVATE.ROOM.DETAIL(room.id)}
                selected={room.id === studyRoomId}
              />
            ))}
          </div>
        )}
        {subjects.length > 0 && (
          <SubjectChips
            studyRoomId={studyRoomId}
            segment={activeTab}
            subjects={subjects}
            selectedCourseId={selectedCourseId}
            className="shrink-0 overflow-visible"
          />
        )}
      </div>
    );

  // 시안 3.1.9 t-room `.risk` 칩(AC-89c)은 머리 카드 안에 둔다. 서버가 준 값만 그린다: 오늘 제출·2일 이상 밀림·답 기다리는 질문·오늘 미제출.
  const riskChips =
    role === 'teacher' && !!summary && segment !== 'lesson' ? (
      <ul
        // 세로 20px: 칩 높이 27.6px 이라 16px 이면 두 줄일 때 44px 누르는 영역이 0.4px 겹쳤다.
        className="gap-x-content-gap flex flex-wrap gap-y-5"
        data-testid="office-risk-chips"
      >
        {summary.submittedTodayCount != null && (
          <li>
            <a
              href={`#${OFFICE_MEMBERS_ANCHOR}`}
              data-testid="office-stat-submitted"
              aria-label={`오늘 제출 ${summary.submittedTodayCount}명, 구성원 칸으로 이동`}
              className={RISK_CHIP}
            >
              오늘 제출 {summary.submittedTodayCount}명
            </a>
          </li>
        )}
        {summary.behindTwoDaysCount != null && (
          <li>
            <Link
              href={`/study-rooms/${studyRoomId}/member`}
              data-testid="office-stat-behind"
              className={RISK_CHIP}
            >
              2일 이상 밀림 {summary.behindTwoDaysCount}명
            </Link>
          </li>
        )}
        <li>
          <Link
            href={`/study-rooms/${studyRoomId}/qna`}
            data-testid="office-stat-qna"
            className={RISK_CHIP}
          >
            {pendingQuestions > 0
              ? `답 기다리는 질문 ${pendingQuestions}`
              : '답 기다리는 질문 없음'}
          </Link>
        </li>
        {summary.unsubmittedTodayCount != null && (
          <li>
            <a
              href={`#${OFFICE_MEMBERS_ANCHOR}`}
              data-testid="office-stat-unsubmitted"
              aria-label={`오늘 미제출 ${summary.unsubmittedTodayCount}명, 구성원 칸으로 이동`}
              className={RISK_CHIP}
            >
              오늘 미제출 {summary.unsubmittedTodayCount}명
            </a>
          </li>
        )}
      </ul>
    ) : null;

  return (
    <div
      className={cn(
        'px-section-gap py-section-gap gap-block-gap max-shell:pb-28 mx-auto flex w-full max-w-295 flex-col',
        role === 'teacher' && 'office-frame-teacher'
      )}
      data-testid="office-frame"
    >
      <ScreenState
        status={
          forbidden
            ? 'forbidden'
            : summaryQuery.isError
              ? 'error'
              : summaryQuery.isPending
                ? 'loading'
                : 'ready'
        }
        error={{ onRetry: () => summaryQuery.refetch() }}
        forbidden={{
          variant: 'page',
          className: 'w-full',
          icon: (
            <Lock
              aria-hidden
              className="size-10"
            />
          ),
          title: '이 방의 구성원이 아니에요',
          description: '초대받은 방만 들어갈 수 있어요',
          action: (
            <Button
              asChild
              size="cta"
            >
              <Link
                href={
                  role === 'teacher'
                    ? PRIVATE.DASHBOARD.TEACHER
                    : PRIVATE.DASHBOARD.STUDENT
                }
              >
                내 방 목록
              </Link>
            </Button>
          ),
        }}
      >
        {/* 1:1 학생 스터디룸의 머리(방 그림·스터디룸·선생님·학생·카톡으로 공유)는 StudentLesson 이 한 번만 그린다. */}
        {studentOverview && summary && (
          <StudentRoomHero
            studyRoomId={studyRoomId}
            summary={summary}
            homeworkStatus={upcoming.status}
            homework={upcoming.items}
          >
            {(upcoming.status === 'ready' || upcoming.status === 'empty') && (
              <MyTurnStrip
                studyRoomId={studyRoomId}
                homework={[...upcoming.items, ...upcoming.restItems]}
                lectures={lecturesQuery.data ?? []}
              />
            )}
          </StudentRoomHero>
        )}
        {!studentOverview && summary && segment !== 'lesson' && (
          <RoomCard
            name={summary.roomName}
            teacherName={summary.teacherName}
            memberCounts={summary.memberCounts}
            noteCount={summary.noteCount}
            kindLabel={kindLabel}
            metaLine={metaLine}
            progress={summary ? roomPeriodProgress(summary) : undefined}
            chips={riskChips ?? undefined}
            artSrc="/studyroom/room-art.jpg"
          />
        )}
      </ScreenState>
      {!forbidden && (
        <>
          {role === 'student' && segment !== 'lesson' && !studentOverview && (
            <TodayLectureCard
              lectures={lecturesQuery.data ?? []}
              className="max-shell:order-1"
            />
          )}
          {!teacherSplit &&
            !studentOverview &&
            (studentStack && memberStrip ? (
              <div className="max-shell:order-6 min-w-0">{memberStrip}</div>
            ) : (
              memberStrip
            ))}
          {teacherOverview && summary && (
            <div
              data-testid="teacher-room-grid"
              className="office-grid gap-block-gap tablet:grid-cols-[minmax(0,1.45fr)_minmax(17.5rem,0.75fr)] grid min-w-0 grid-cols-1 items-start"
            >
              <TeacherOpsStrip
                studyRoomId={studyRoomId}
                pendingQuestions={pendingQuestions}
                // summary.lectureCount 는 수업노트 수다. 강의 수는 recordedLectureCount.
                lectureCount={summary.recordedLectureCount}
                upcomingHomework={upcoming.items}
                homeworkStatus={upcoming.status}
                onRetryHomework={upcoming.refetch}
                courseQuery={
                  selectedCourseId ? `?course=${selectedCourseId}` : ''
                }
                withNotice={false}
                latestLecture={pickLatestLecture(
                  lecturesQuery.data,
                  selectedCourseId
                )}
              />
              <aside
                aria-label="교무실 오른쪽 칸"
                data-testid="office-aside"
                className="gap-block-gap flex min-w-0 flex-col"
              >
                <OfficeNoticeCard
                  studyRoomId={studyRoomId}
                  status={noticeStatus}
                  notice={latestNotice ?? null}
                  onRetry={() => noticesQuery.refetch()}
                  count={noticesQuery.data?.length}
                  action={
                    <Link
                      href={`/study-rooms/${studyRoomId}/notice${
                        selectedCourseId ? `?course=${selectedCourseId}` : ''
                      }`}
                      className={cn(PRIMARY_ACTION, 'self-start')}
                    >
                      공지 쓰기
                    </Link>
                  }
                />
                {memberStrip}
                <OfficeTodayCard
                  studyRoomId={studyRoomId}
                  unsubmittedCount={summary.unsubmittedTodayCount}
                  pendingQuestions={pendingQuestions}
                />
              </aside>
            </div>
          )}
          {!studentOverview && chipRow}
          {studentOnePage && segment !== 'note' && segment !== 'lesson' && (
            <Link
              href={`/study-rooms/${studyRoomId}/note`}
              data-testid="office-back-overview"
              className="font-body2-heading text-text-sub min-h-touch-min inline-flex items-center self-start underline"
            >
              ‹ 스터디룸 한 화면으로
            </Link>
          )}
          {segment !== 'lesson' && !studentOnePage && (
            <div
              className={cn(
                'gap-content-gap flex flex-wrap items-center justify-between',
                studentStack && 'max-shell:order-3'
              )}
            >
              <SegmentedTabs
                ariaLabel="교무실 탭"
                variant="underline"
                value={activeTab}
                items={TABS.map((tab) => ({
                  id: tab.id,
                  label: tab.label,
                  icon: (
                    <tab.Icon
                      aria-hidden
                      className="size-4"
                    />
                  ),
                  badge:
                    tab.id === 'qna' && pendingQuestions > 0
                      ? pendingQuestions
                      : undefined,
                  href: `/study-rooms/${studyRoomId}/${tab.path}${
                    selectedCourseId ? `?course=${selectedCourseId}` : ''
                  }`,
                }))}
              />
            </div>
          )}
          {role === 'teacher' &&
            (segment === 'note' || segment === 'homework') && (
              <TeacherCreateActions
                studyRoomId={studyRoomId}
                segment={segment}
              />
            )}
          {role === 'student' &&
            segment !== 'lesson' &&
            !studentOverview &&
            !!summary && (
              <Button
                asChild
                size="cta"
                className="shadow-odok-card shell:right-8 shell:bottom-8 fixed right-4 bottom-[calc(var(--spacing-odok-tabbar-total)+1rem)] z-(--z-layer-chrome)"
              >
                <Link
                  href={`/study-rooms/${studyRoomId}/qna/new`}
                  data-testid="office-ask-fab"
                >
                  <MessageSquare
                    aria-hidden
                    className="size-5"
                  />
                  질문 올리기
                </Link>
              </Button>
            )}
          {studentOverview && summary && (
            <div
              data-testid="student-room-grid"
              className="gap-block-gap tablet:grid-cols-[minmax(0,1.45fr)_minmax(17.5rem,0.75fr)] grid min-w-0 grid-cols-1 items-start"
            >
              <div className="gap-block-gap flex min-w-0 flex-col">
                <UpcomingHomework
                  studyRoomId={studyRoomId}
                  status={upcoming.status}
                  items={upcoming.items}
                  restItems={upcoming.restItems}
                  onRetry={upcoming.refetch}
                  emptyHint={{
                    title: '이번 주 과제가 없어요',
                    hint: '선생님이 내면 여기와 내 학습에 같이 떠요.',
                  }}
                />
                <section
                  id={MY_TURN_ANCHORS.qna}
                  aria-label="질문과 답변"
                  data-testid="office-qna-section"
                  className="border-line-line1 rounded-card p-card-pad gap-block-gap flex flex-col border bg-white"
                >
                  <div className="gap-content-gap flex items-baseline justify-between">
                    <h2 className="font-headline2-heading text-text-main">
                      질문과 답변
                    </h2>
                    <Link
                      href={`/study-rooms/${studyRoomId}/qna`}
                      data-testid="office-qna-all"
                      className="font-caption-heading text-gray-9 min-h-touch-min inline-flex items-center underline"
                    >
                      전체 보기
                    </Link>
                  </div>
                  <StudentQnaCards
                    studyRoomId={studyRoomId}
                    empty={
                      <>
                        <b className="font-body2-heading text-text-main block">
                          아직 질문이 없어요
                        </b>
                        막힌 문제를 사진으로 찍어 물어보면 선생님이 답해요.
                      </>
                    }
                  />
                  <Button
                    asChild
                    variant="outlined"
                    size="compact"
                    className="self-end"
                  >
                    <Link
                      href={`/study-rooms/${studyRoomId}/qna/new`}
                      data-testid="office-ask-link"
                    >
                      <MessageSquare
                        aria-hidden
                        className="size-4"
                      />
                      질문 올리기
                    </Link>
                  </Button>
                </section>
                <TodayLectureCard lectures={lecturesQuery.data ?? []} />
              </div>
              <aside
                aria-label="교무실 오른쪽 칸"
                data-testid="office-aside"
                className="gap-block-gap flex min-w-0 flex-col"
              >
                <OfficeNoticeCard
                  studyRoomId={studyRoomId}
                  status={noticeStatus}
                  notice={latestNotice ?? null}
                  onRetry={() => noticesQuery.refetch()}
                  emptyHint={STUDENT_NOTICE_EMPTY}
                />
                {memberStrip}
              </aside>
            </div>
          )}
          {studentOverview && chipRow}
          <div
            className={cn(
              'gap-block-gap grid min-w-0 grid-cols-1 items-start',
              studentStack && !studentOverview && 'max-shell:contents',
              showAside &&
                'shell:grid-cols-[minmax(0,1fr)_var(--spacing-office-aside)]'
            )}
          >
            <div
              className={cn(
                'min-w-0 overflow-x-auto',
                studentStack && !studentOverview && 'max-shell:order-4'
              )}
              data-testid="office-main"
            >
              {routeSlot(children)}
            </div>
            {showAside && (
              <aside
                aria-label="교무실 오른쪽 칸"
                data-testid="office-aside"
                className={cn(
                  'gap-block-gap flex min-w-0 flex-col',
                  studentStack && 'max-shell:order-2'
                )}
              >
                <UpcomingHomework
                  studyRoomId={studyRoomId}
                  status={upcoming.status}
                  items={upcoming.items}
                  restItems={upcoming.restItems}
                  onRetry={upcoming.refetch}
                />
                <OfficeNoticeCard
                  studyRoomId={studyRoomId}
                  status={noticeStatus}
                  notice={latestNotice ?? null}
                  onRetry={() => noticesQuery.refetch()}
                  emptyHint={
                    role === 'student' ? STUDENT_NOTICE_EMPTY : undefined
                  }
                />
                {teacherSplit && memberStrip}
              </aside>
            )}
          </div>
        </>
      )}
    </div>
  );
};
