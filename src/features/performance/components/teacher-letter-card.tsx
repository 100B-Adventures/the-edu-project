import Image from 'next/image';

import { monthDayLabel } from '@/features/app-shell/model/format';
import { ODOK_ASSETS } from '@/shared/assets/odok-assets';
import { Button } from '@/shared/components/ui/button';
import { withTeacherTitle } from '@/shared/lib/teacher-title';

export type LetterView = {
  id: number;
  text: string;
  /** 보낸 시각(ISO). 없으면 빈 문자열. */
  at: string;
  teacherName?: string;
  /** 읽음 값이 있는 편지(/student/letters)만 true 가 될 수 있다. */
  unread?: boolean;
  /** 편지와 빠른 메시지는 번호가 따로라 key 를 나눌 때 쓴다. 없으면 편지다. */
  source?: 'letter' | 'message';
};

/** '2026-11-19T22:40:00' → '11/19 22:40'. */
const stampTime = (iso: string) => {
  const match = /^\d{4}-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?/.exec(iso);
  if (!match) return '';
  const day = `${Number(match[1])}/${Number(match[2])}`;
  return match[3] ? `${day} ${match[3]}` : day;
};

/** 시안 perf.html `.lt`: 옅은 노란 편지지, 왼쪽 주황 세로줄, 얼굴, 이름, 새 편지, 시각, 본문, 도장. */
export const TeacherLetterCard = ({
  letter,
  onOpen,
}: {
  letter: LetterView;
  onOpen?: (id: number) => void;
}) => {
  const name = letter.teacherName?.trim();
  const title = `${withTeacherTitle(name)} 편지`;
  const body = (
    <>
      <span className="flex flex-wrap items-center gap-2 pr-14">
        <Image
          src={ODOK_ASSETS.icon.profileTeacher}
          alt=""
          width={28}
          height={28}
          className="size-7 rounded-full"
        />
        <b className="font-caption-heading text-text-main">{title}</b>
        {letter.unread && onOpen && <span className="sr-only">· 안 읽음</span>}
        {letter.unread && (
          <span className="bg-orange-1 text-orange-11 rounded-pill font-caption-heading px-2">
            새 편지
          </span>
        )}
        <time
          dateTime={letter.at}
          title={monthDayLabel(letter.at)}
          className="font-caption-normal text-gray-9 shell:ml-auto shell:w-auto shell:pl-0 w-full pl-9"
        >
          {stampTime(letter.at)}
        </time>
      </span>
      <span className="font-body2-normal text-text-main mt-1.5 block font-serif whitespace-pre-line">
        {letter.text}
      </span>
      <span
        aria-hidden="true"
        className="odok-letter-stamp"
      >
        {name && (
          <>
            {name.slice(0, 1)}쌤
            <br />
          </>
        )}
        LETTER
      </span>
    </>
  );
  return (
    <div
      data-testid="perf-teacher-letter"
      className="odok-letter shell:pl-6 shell:pr-18 shell:py-5 py-3.5 pr-4 pl-4"
    >
      {letter.unread && onOpen ? (
        <Button
          type="button"
          variant="unstyled"
          size="none"
          onClick={() => onOpen(letter.id)}
          className="min-h-touch-min block w-full text-left whitespace-normal"
        >
          {body}
        </Button>
      ) : (
        body
      )}
    </div>
  );
};
