'use client';

import React, { useEffect, useState } from 'react';

import { useParams, usePathname, useRouter } from 'next/navigation';

import BackLink from '@/features/dashboard/studynote/components/back-link';
import { HomeworkTabShell } from '@/features/homework/components/homework-tab-shell';
import { StudyNoteTab } from '@/features/study-notes/components/study-note-tab';
import { StudyNoteGroupContext } from '@/features/study-notes/contexts/study-note-group.context';
import { StudyroomSidebar } from '@/features/study-rooms/components/sidebar';
import { ColumnLayout } from '@/layout/column-layout';
import { PRIVATE } from '@/shared/constants';
import { useRole } from '@/shared/hooks/use-role';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';
import { routeSlot } from '@/shared/lib/route-slot';

type LayoutProps = {
  children: React.ReactNode;
};

export default function HomeworkLayout({ children }: LayoutProps) {
  const { role, isLoading } = useRole();
  const params = useParams();
  const path = usePathname();
  const router = useRouter();
  const studyRoomId = Number(params.id);

  const [selectedGroupId, setSelectedGroupId] = useState<number | 'all'>('all');

  const pathSegments = path.split('/').filter(Boolean);
  const segment = pathSegments[pathSegments.length - 1];
  const secondLastSegment = pathSegments[pathSegments.length - 2];

  const isHomeworkRootPage = segment === 'homework';
  const isHomeworkDetailPage =
    secondLastSegment === 'homework' && segment !== 'new';
  // mvp-g(2026-08-03)는 학생·학부모에게 과제를 숨겼다. mvp-h 셸은 교무실·스터디룸 탭을
  // 강의·과제·공지·질문 넷으로 두고 학생이 과제를 열어 제출한다(PRD AC-67a·67c, S11).
  // 셸이 켜지면 학생에게 과제를 연다. 학부모와 셸 꺼짐은 기존대로 숨긴다.
  const isHomeworkHiddenRole =
    role === 'ROLE_PARENT' ||
    (role === 'ROLE_STUDENT' && !isMvpHShellEnabled());

  useEffect(() => {
    if (isLoading || !isHomeworkHiddenRole) return;

    router.replace(PRIVATE.NOTE.LIST(studyRoomId));
  }, [isHomeworkHiddenRole, isLoading, router, studyRoomId]);

  if (isLoading || !role || isHomeworkHiddenRole) {
    return null;
  }

  // mvp-h 셸: 교무실 틀(OfficeFrame)이 이미 머리·탭·방 메뉴를 그린다. 여기서 옛 방 카드와 탭을 또 그리지 않는다.
  if (
    isHomeworkRootPage &&
    isMvpHShellEnabled() &&
    (role === 'ROLE_TEACHER' || role === 'ROLE_STUDENT')
  ) {
    return <>{children}</>;
  }

  if (isHomeworkRootPage) {
    return (
      <StudyNoteGroupContext.Provider
        value={{ selectedGroupId, setSelectedGroupId }}
      >
        <ColumnLayout>
          <ColumnLayout.Left>
            <StudyroomSidebar
              studyRoomId={studyRoomId}
              segment={segment}
              selectedGroupId={selectedGroupId}
              onSelectGroup={setSelectedGroupId}
            />
          </ColumnLayout.Left>
          <ColumnLayout.Right className="desktop:max-w-reading desktop:px-8 flex h-[400px] flex-col gap-3 rounded-[12px]">
            <div>
              <StudyNoteTab
                mode={role}
                studyRoomId={studyRoomId}
                path={segment}
              />
              <div className="border-line-line1 flex flex-col gap-9 rounded-tr-[12px] rounded-b-[12px] border bg-white p-8">
                <HomeworkTabShell
                  mode={role}
                  path={segment}
                  studyRoomId={studyRoomId}
                />
              </div>
            </div>
            {children}
          </ColumnLayout.Right>
        </ColumnLayout>
      </StudyNoteGroupContext.Provider>
    );
  }

  if (isHomeworkDetailPage) {
    return (
      <ColumnLayout className="items-start">
        <div className="flex w-full flex-col">
          <BackLink />
          <div className="desktop:flex-row desktop:items-start desktop:p-6 flex w-full flex-col gap-6">
            {routeSlot(children)}
          </div>
        </div>
      </ColumnLayout>
    );
  }

  return (
    <ColumnLayout className="items-start">
      <div className="flex w-full flex-col">
        <BackLink />
        {routeSlot(children)}
      </div>
    </ColumnLayout>
  );
}
