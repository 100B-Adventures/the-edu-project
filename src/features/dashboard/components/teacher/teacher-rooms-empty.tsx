import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

/** 수업이 하나도 없는 선생님의 학생 현황. 셸에서는 시안 t-home `#empty=1` 의 글과 두 단추. */
export const TeacherRoomsEmpty = ({ onInvite }: { onInvite: () => void }) => {
  const shell = isMvpHShellEnabled();
  return (
    <section
      className="border-gray-4 py-empty-pad-y px-empty-pad-x rounded-card border border-dashed bg-white text-center"
      data-testid="teacher-rooms-empty"
    >
      <h2 className="text-gray-12 font-body1-heading">
        {shell ? '아직 학생이 없어요' : '아직 스터디룸이 하나도 없어요'}
      </h2>
      <p className="text-gray-9 mt-2 text-sm leading-relaxed">
        {shell
          ? '수업을 만들고 학생을 초대하면 여기에 모여요'
          : '학생 한 명당 스터디룸 하나가 기본입니다. 학생이 초대 링크로 들어오면 그 학생 스터디룸이 자동으로 생기고, 여기에 카드로 쌓입니다. 먼저 만들어 두고 학생을 부를 수도 있습니다.'}
      </p>
      <div className="gap-inline-gap mt-5 flex flex-wrap justify-center">
        {shell ? (
          <>
            <Button
              asChild
              variant="key"
              className="min-h-empty-cta"
            >
              <Link href="/study-rooms/new">첫 수업 만들기</Link>
            </Button>
            <Button
              className="min-h-empty-cta"
              onClick={onInvite}
            >
              학생 초대
            </Button>
          </>
        ) : (
          <>
            <Link
              href="/study-rooms/new"
              className="bg-odok-cta border-odok-cta text-gray-white min-h-empty-cta rounded-button px-button-default-x inline-flex items-center border text-sm font-bold"
            >
              첫 스터디룸 만들기
            </Link>
            <Link
              href="/dashboard/teacher/my"
              className="border-gray-3 min-h-empty-cta rounded-button px-button-default-x inline-flex items-center border bg-white text-sm font-bold"
            >
              학생 초대 코드 보기
            </Link>
          </>
        )}
      </div>
    </section>
  );
};
