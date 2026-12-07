import Link from 'next/link';

import { PRIVATE } from '@/shared/constants';

type TeacherOpsStripProps = {
  studyRoomId: number;
  pendingQuestions: number;
  courseQuery: string;
};

/**
 * 오늘 할 운영(3.1.9 t-room 의 강의 운영·과제 제출 현황·답해야 할 질문·공지). 서버 숫자가 있는 칸(답 대기 질문)만 숫자를 쓰고,
 * 나머지는 해당 탭으로 가는 링크로 둔다. 숫자를 만들어 넣지 않는다.
 */
export const TeacherOpsStrip = ({
  studyRoomId,
  pendingQuestions,
  courseQuery,
}: TeacherOpsStripProps) => {
  const base = `/study-rooms/${studyRoomId}`;
  const cards = [
    {
      key: 'lecture',
      title: '강의 운영',
      action: '강의 관리',
      href: `${base}/note${courseQuery}`,
    },
    {
      key: 'homework',
      title: '과제 제출 현황',
      action: '미제출 학생 보기',
      href: `${PRIVATE.HOMEWORK.LIST(studyRoomId)}${courseQuery}`,
    },
    {
      key: 'qna',
      title:
        pendingQuestions > 0
          ? `답해야 할 질문 ${pendingQuestions}`
          : '답해야 할 질문',
      action: '질문 보기',
      href: `${base}/qna${courseQuery}`,
    },
    {
      key: 'notice',
      title: '공지',
      action: '공지 쓰기',
      href: `${base}/notice${courseQuery}`,
    },
  ];
  return (
    <section
      aria-label="오늘 할 운영"
      className="gap-content-gap flex flex-col"
      data-testid="teacher-ops-strip"
    >
      <h2 className="font-headline2-heading text-text-main">오늘 할 운영</h2>
      <ul className="gap-content-gap grid grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <li
            key={card.key}
            className="border-line-line1 rounded-card p-card-pad flex flex-col gap-2 border bg-white"
          >
            <span className="font-body1-heading text-text-main">
              {card.title}
            </span>
            <Link
              href={card.href}
              className="border-line-line2 rounded-pill font-label-heading text-text-main min-h-touch-min inline-flex items-center self-start border px-3"
            >
              {card.action}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};
