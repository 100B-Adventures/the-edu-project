'use client';

import Image from 'next/image';

import type { ReceivedJoinRequest } from '@/entities/study-room';
import { useSession } from '@/providers/session/session-context';
import { Button } from '@/shared/components/ui/button';
import { X } from 'lucide-react';

import {
  type CardState,
  useReceivedRequests,
} from '../hooks/use-received-requests';
import { RECEIVED_MESSAGES } from '../model/received-request';

const NOTICE_ROW =
  'bg-gray-1 rounded-section font-body2-heading text-text-main gap-inline-gap flex items-center py-3 pr-3 pl-4';

type CardProps = {
  request: ReceivedJoinRequest;
  state: CardState;
  first: boolean;
  onAccept: () => void;
  onReject: () => void;
};

const ReceivedRequestCard = ({
  request,
  state,
  first,
  onAccept,
  onReject,
}: CardProps) => {
  const busy = state.phase === 'accepting' || state.phase === 'rejecting';
  return (
    <section
      aria-label={`${request.teacherName} 선생님의 수업 초대`}
      data-testid="received-request-card"
      className="border-odok-ink rounded-section shell:grid-cols-[4rem_minmax(0,1fr)_16.25rem] shell:gap-x-5 shell:px-6 shell:py-5 grid grid-cols-[3.25rem_minmax(0,1fr)] items-center gap-x-3.5 gap-y-1 border-2 bg-white p-4 break-keep"
    >
      <Image
        src="/odok/icon/profile-teacher.png"
        alt=""
        width={64}
        height={64}
        className="bg-gray-1 shell:row-span-2 shell:size-16 shell:self-center size-13 self-start rounded-full"
      />
      <div className="shell:self-end wrap-anywhere min-w-0">
        <h2
          className="font-body1-heading shell:font-headline2-heading text-text-main"
          data-clarity-mask="True"
        >
          {request.teacherName} 선생님이 수업에 초대했어요
        </h2>
        <p
          className="font-body1-heading text-text-main"
          data-clarity-mask="True"
        >
          {request.studyRoomName}
        </p>
      </div>
      <p className="font-body2-normal text-text-sub1 shell:col-start-2 shell:col-end-3 shell:row-start-2 col-span-full mt-2">
        수락하면 선생님이{' '}
        <b className="text-text-main">
          내 노트와 수업 문제 풀이, 최근 학습 기록
        </b>
        을 봐요.
      </p>
      <div className="shell:col-span-1 shell:col-start-3 shell:row-span-2 shell:row-start-1 shell:mt-0 col-span-full mt-3 grid grid-cols-[1fr_1.5fr] gap-2">
        <Button
          variant="secondary"
          size="cta"
          disabled={busy}
          onClick={onReject}
        >
          거절
        </Button>
        {/* 화면에 주황 핵심 단추는 하나(D-193). 둘째 카드부터는 검정. */}
        <Button
          variant={first ? 'key' : 'primary'}
          size="cta"
          disabled={busy}
          isLoading={state.phase === 'accepting'}
          loadingText="연결하는 중"
          onClick={onAccept}
        >
          수락
        </Button>
        <p className="font-caption-normal text-text-sub2 col-span-full text-center">
          아는 선생님이 아니면 거절하세요
        </p>
      </div>
      {state.error && (
        <p
          role="alert"
          className="bg-orange-1 text-system-warning-text rounded-button font-body2-heading col-span-full mt-3 px-3.5 py-3"
        >
          {state.error}
        </p>
      )}
    </section>
  );
};

const CloseButton = ({ onClick }: { onClick: () => void }) => (
  <Button
    variant="ghost"
    size="icon"
    aria-label="닫기"
    onClick={onClick}
    className="shrink-0"
  >
    <X
      aria-hidden="true"
      className="size-5"
    />
  </Button>
);

const ReceivedRequests = ({ memberId }: { memberId: number }) => {
  const { items, stateOf, loadFailed, reload, accept, reject, dismiss } =
    useReceivedRequests(memberId);

  if (loadFailed) {
    return (
      <div
        role="status"
        className={`${NOTICE_ROW} col-span-full`}
      >
        <p className="min-w-0 flex-1 break-keep">
          받은 요청을 불러오지 못했어요
        </p>
        <Button
          variant="secondary"
          size="small"
          onClick={reload}
          className="min-h-touch-min"
        >
          다시 불러오기
        </Button>
      </div>
    );
  }
  // 불러오는 중과 요청 없음은 홈을 지금 그대로 둔다.
  if (items.length === 0) return null;

  const firstCard = items.find((item) =>
    ['idle', 'accepting', 'rejecting'].includes(stateOf(item.id).phase)
  );
  return (
    <div className="gap-block-gap col-span-full flex flex-col">
      {items.map((request) => {
        const state = stateOf(request.id);
        if (state.phase === 'rejected' || state.phase === 'cancelled') {
          return (
            <div
              key={request.id}
              role="status"
              className={NOTICE_ROW}
            >
              <p className="min-w-0 flex-1 break-keep">
                {RECEIVED_MESSAGES[state.phase]}
              </p>
              <CloseButton onClick={() => dismiss(request.id)} />
            </div>
          );
        }
        if (state.phase === 'expired') {
          return (
            <div
              key={request.id}
              role="status"
              className={NOTICE_ROW}
            >
              <p className="min-w-0 flex-1 break-keep">
                {RECEIVED_MESSAGES.expired}
              </p>
              <Button
                variant="secondary"
                size="small"
                onClick={() => dismiss(request.id)}
                className="min-h-touch-min shrink-0"
              >
                확인
              </Button>
            </div>
          );
        }
        return (
          <ReceivedRequestCard
            key={request.id}
            request={request}
            state={state}
            first={request.id === firstCard?.id}
            onAccept={() => void accept(request)}
            onReject={() => void reject(request)}
          />
        );
      })}
    </div>
  );
};

/** 학생 홈 맨 위의 받은 요청. 학생이 아니면 아무것도 부르지 않는다. */
export const ReceivedRequestSection = () => {
  const { member } = useSession();
  if (member?.role !== 'ROLE_STUDENT') return null;
  return (
    <ReceivedRequests
      key={member.id}
      memberId={member.id}
    />
  );
};
