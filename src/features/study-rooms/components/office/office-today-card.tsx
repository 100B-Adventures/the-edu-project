import Link from 'next/link';

import { Square } from 'lucide-react';

type OfficeTodayCardProps = {
  studyRoomId: number;
  /** 오늘 미제출 인원. 서버가 안 주면 그 줄을 그리지 않는다. */
  unsubmittedCount?: number | null;
  pendingQuestions: number;
};

/** 선생님 교무실 오른쪽 칸 마지막 카드 "오늘 할 운영"(시안 3.1.9 t-room). 할 일이 없으면 카드를 그리지 않는다. */
export const OfficeTodayCard = ({
  studyRoomId,
  unsubmittedCount,
  pendingQuestions,
}: OfficeTodayCardProps) => {
  const base = `/study-rooms/${studyRoomId}`;
  const items = [
    ...(unsubmittedCount
      ? [
          {
            href: `${base}/homework`,
            title: `미제출 ${unsubmittedCount}명 확인`,
            hint: '과제 마감 전',
          },
        ]
      : []),
    ...(pendingQuestions > 0
      ? [
          {
            href: `${base}/qna`,
            title: `질문 ${pendingQuestions}개 답변`,
            hint: '학생 대기 중',
          },
        ]
      : []),
  ];
  if (items.length === 0) return null;
  return (
    <section
      aria-label="오늘 할 운영"
      data-testid="office-today-card"
      className="border-line-line1 rounded-card p-card-pad gap-block-gap flex flex-col border bg-white"
    >
      <h3 className="font-headline2-heading text-text-main">오늘 할 운영</h3>
      <ul className="gap-inline-gap flex flex-col">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="border-line-line1 rounded-card min-h-touch-min gap-content-gap flex items-center border px-3 py-2"
            >
              <Square
                aria-hidden
                className="text-orange-9 size-4.5 shrink-0"
              />
              <span className="flex min-w-0 flex-col">
                <b className="font-body2-heading text-text-main">
                  {item.title}
                </b>
                <small className="font-caption-normal text-gray-9">
                  {item.hint}
                </small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};
