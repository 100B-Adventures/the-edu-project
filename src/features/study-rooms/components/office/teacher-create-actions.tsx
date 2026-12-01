'use client';

import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { PRIVATE } from '@/shared/constants';

type TeacherCreateActionsProps = {
  studyRoomId: number;
  segment: 'note' | 'homework';
};

/**
 * 교무실 선생님 올리기 버튼(시안 t-room.html:102-103, FDD RM2·RM3, 대조표 #67·#68).
 * 강의 탭: 강의 영상 올리기 · 자료 올리기. 과제 탭: 문제 내기 · N회독 필수로 / 개념노트 과제 내기 · 내 노트로.
 */
export const TeacherCreateActions = ({
  studyRoomId,
  segment,
}: TeacherCreateActionsProps) => {
  const base = PRIVATE.ROOM.DETAIL(studyRoomId).replace(/\/note$/, '');
  const items =
    segment === 'note'
      ? [
          {
            label: '강의 영상 올리기',
            href: `${base}/note/new?type=VIDEO`,
            primary: true,
          },
          {
            label: '자료 올리기',
            href: `${base}/note/new?type=FILE`,
            primary: false,
          },
        ]
      : [
          {
            label: '문제 내기 · N회독 필수로',
            href: `${base}/homework/new?kind=PROBLEM_REVIEW`,
            primary: true,
          },
          {
            label: '개념노트 과제 내기 · 내 노트로',
            href: `${base}/homework/new?kind=NOTE`,
            primary: false,
          },
        ];
  return (
    <div
      className="gap-content-gap flex flex-wrap"
      data-testid="teacher-create-actions"
    >
      {items.map((entry) => (
        <Button
          key={entry.label}
          asChild
          size="small"
          variant={entry.primary ? undefined : 'outlined'}
        >
          <Link href={entry.href}>{entry.label}</Link>
        </Button>
      ))}
    </div>
  );
};
