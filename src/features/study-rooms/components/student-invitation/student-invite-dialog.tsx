'use client';

import { useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import { useTeacherStudyRoomsQuery } from '@/features/study-rooms/hooks';
import { Button } from '@/shared/components/ui/button';
import { Dialog } from '@/shared/components/ui/dialog';
import { PRIVATE } from '@/shared/constants';
import { ChevronDown, X } from 'lucide-react';

import { InviteEmailSection } from './invite-email-section';
import { InviteLinkSection } from './invite-link-section';
import { InviteLoadError, InviteSkeleton } from './invite-parts';
import { SentRequestsSection } from './sent-requests-section';

/**
 * 학생 초대 창(t.students·t.class·t.my 가 함께 쓴다). 위는 초대 링크, 아래는 이메일 요청과 보낸 요청.
 * 열 때만 마운트한다. 닫히면 적던 글과 안내는 버린다.
 */
export const StudentInviteDialog = ({
  initialStudyRoomId,
  onClose,
}: {
  initialStudyRoomId?: number;
  onClose: () => void;
}) => {
  const router = useRouter();
  const rooms = useTeacherStudyRoomsQuery();
  const [selectedId, setSelectedId] = useState(initialStudyRoomId);
  // 닫으면 열었던 단추로 돌아간다.
  const openerRef = useRef(
    typeof document === 'undefined'
      ? null
      : (document.activeElement as HTMLElement | null)
  );
  const contentRef = useRef<HTMLDivElement>(null);
  const list = rooms.data ?? [];
  const room = list.find((item) => item.id === selectedId) ?? list[0];

  const makeFirstRoom = () => {
    onClose();
    router.push(PRIVATE.ROOM.CREATE);
  };

  return (
    <Dialog
      isOpen
      onOpenChange={(open) => !open && onClose()}
    >
      <Dialog.Content
        ref={contentRef}
        className="text-heading-wrap max-sheet:h-full max-sheet:max-h-full max-sheet:max-w-full max-sheet:rounded-none max-w-dialog-wide overflow-hidden rounded-3xl bg-white p-0 outline-none focus-visible:outline-none"
        onOpenAutoFocus={(event) => {
          // 열자마자 이메일 칸이나 선택 칸으로 가면 휴대폰 글자판이 창을 덮는다.
          event.preventDefault();
          contentRef.current?.focus({ preventScroll: true });
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          openerRef.current?.focus();
        }}
      >
        <header className="flex shrink-0 items-center justify-between gap-3 px-5 pt-3 pb-1 sm:px-7">
          <Dialog.Title className="text-gray-12 font-headline1-heading">
            학생 초대
          </Dialog.Title>
          <Button
            variant="ghost"
            size="icon"
            aria-label="닫기"
            onClick={onClose}
          >
            <X
              aria-hidden
              className="size-5"
            />
          </Button>
        </header>
        <Dialog.Description className="sr-only">
          초대 링크를 보내거나 이메일로 참여 요청을 보냅니다.
        </Dialog.Description>
        <div className="gap-section-gap flex min-h-0 flex-1 flex-col overflow-y-auto px-5 pt-2 pb-7 sm:px-7">
          {rooms.isPending ? (
            <InviteSkeleton />
          ) : rooms.isError && !rooms.data ? (
            <InviteLoadError
              message="수업 목록을 불러오지 못했어요."
              onRetry={() => void rooms.refetch()}
            />
          ) : !room ? (
            <div className="bg-gray-2 rounded-card flex flex-col items-center gap-3 px-5 py-7 text-center">
              <b className="text-gray-12 font-body1-heading">
                아직 수업이 없어요
              </b>
              <span className="text-gray-10 text-sm font-semibold">
                수업을 먼저 만들면 학생을 초대할 수 있어요
              </span>
              <Button
                variant="key"
                onClick={makeFirstRoom}
              >
                첫 수업 만들기
              </Button>
            </div>
          ) : (
            <>
              <label className="flex flex-col gap-2">
                <span className="text-gray-12 text-sm font-extrabold">
                  어느 수업에 초대할까요?
                </span>
                <span className="relative">
                  <select
                    value={room.id}
                    onChange={(event) =>
                      setSelectedId(Number(event.target.value))
                    }
                    className="focus-ring border-gray-4 text-gray-12 rounded-button h-control-md w-full appearance-none truncate border bg-white pr-11 pl-4 text-base font-semibold"
                  >
                    {list.map((item) => (
                      <option
                        key={item.id}
                        value={item.id}
                      >
                        {item.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden
                    className="pointer-events-none absolute top-4 right-3.5 size-5"
                  />
                </span>
              </label>
              <InviteLinkSection
                key={`link-${room.id}`}
                studyRoomId={room.id}
              />
              <hr className="border-gray-3" />
              <InviteEmailSection
                key={`email-${room.id}`}
                studyRoomId={room.id}
              />
              <SentRequestsSection
                key={`sent-${room.id}`}
                studyRoomId={room.id}
              />
            </>
          )}
        </div>
      </Dialog.Content>
    </Dialog>
  );
};
