import Link from 'next/link';

import { ErrorReason } from '@/features/invite/types';
import { Button } from '@/shared/components/ui/button';
import { PUBLIC } from '@/shared/constants';

import { INVITE_COPY } from '../constants/invite-copy';
import {
  INVITE_BUTTON_CLASS,
  InviteColumn,
  InviteNotice,
} from './invite-layout';

/** 로그인·프로필 만들기를 거쳐 수락하다 실패한 사람이 보는 글. 초대장 화면의 상태와 같은 글이다. */
const REASON_NOTICE: Record<
  ErrorReason,
  { title: string; description: string; image: string }
> = {
  ROLE_NOT_MATCH: INVITE_COPY.role,
  ALREADY_PARTICIPATED: INVITE_COPY.in,
  STUDY_ROOM_CAPACITY_EXCEEDED: INVITE_COPY.full,
  CLOSED: INVITE_COPY.closed,
  EXPIRED_LINK: INVITE_COPY.off,
  INVALID_LINK: {
    title: '지금 링크를 열지 못했어요',
    description: '잠시 뒤 다시 열어 주세요.',
    image: INVITE_COPY.net.image,
  },
};

type InviteErrorContentProps = {
  reason: ErrorReason;
  /** 열지 못한 초대. 있으면 같은 링크를 다시 연다. */
  token?: string | null;
};

export const InviteErrorContent = ({
  reason,
  token,
}: InviteErrorContentProps) => {
  const retryToken = reason === 'INVALID_LINK' ? token : null;

  return (
    <InviteColumn>
      <InviteNotice {...REASON_NOTICE[reason]} />
      <div className="grid grid-cols-1 gap-2">
        {retryToken ? (
          // 화면을 새로 읽어야 실패한 조회 결과가 남지 않는다.
          <Button
            asChild
            variant="key"
            size="none"
            className={INVITE_BUTTON_CLASS}
          >
            <a href={PUBLIC.CORE.INVITE.OPEN(retryToken)}>다시 시도</a>
          </Button>
        ) : null}
        <Button
          asChild
          variant={retryToken ? 'secondary' : 'primary'}
          size="none"
          className={INVITE_BUTTON_CLASS}
        >
          <Link href={PUBLIC.CORE.LOGIN}>오독공 홈으로</Link>
        </Button>
      </div>
    </InviteColumn>
  );
};
