'use client';

import { useRef, useState } from 'react';

import Image from 'next/image';

import { PinOverlay } from '@/features/note-pin/ui/pin-overlay';
import {
  TeacherHandwritingError,
  TeacherHandwritingLayer,
  useSeen,
  useTeacherPageHandwriting,
} from '@/features/note-pin/ui/teacher-page-handwriting';
import { PinAuthorBadge } from '@/features/unit-note/components/odokgong/pin-author';
import {
  useNotePinMutations,
  useNotePins,
} from '@/features/unit-note/hooks/use-note-collaboration';
import { pinNumbers } from '@/features/unit-note/lib/pin-numbers';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { cn } from '@/shared/lib/utils';
import { useMemberStore } from '@/store';

type NotePage = {
  pageId: number;
  position: number;
  viewUrl: string | null;
  source?: string;
};

type Draft = { x: number; y: number };

/** 선생님 한 쪽: 그림을 누르면 그 자리에 핀을 꽂고, 번호 표식·목록·해결을 한 곳에서 한다. */
const TeacherPage = ({ page }: { page: NotePage }) => {
  const pins = useNotePins(page.pageId, 'teacher');
  const mutations = useNotePinMutations(page.pageId, 'teacher');
  const itemRef = useRef<HTMLLIElement>(null);
  const handwriting = useTeacherPageHandwriting(
    page.pageId,
    page.source,
    useSeen(itemRef)
  );
  const [draft, setDraft] = useState<Draft | null>(null);
  const [body, setBody] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const myId = useMemberStore((state) => state.member?.id);

  const shown = (pins.data ?? []).filter(
    (pin) =>
      (pin.authorKind === 'TEACHER' || pin.authorKind === 'AI') &&
      pin.status !== 'HIDDEN'
  );
  // A218: 내가 거둔 핀은 그림에서 빠지고, 목록에 '거둠'으로 남아 다시 꽂을 수 있다.
  const isMine = (pin: { author?: { memberId: number | null } | null }) =>
    myId !== undefined && pin.author?.memberId === myId;
  const withdrawn = (pins.data ?? []).filter(
    (pin) =>
      pin.authorKind === 'TEACHER' && pin.status === 'HIDDEN' && isMine(pin)
  );
  const listed = [...shown, ...withdrawn];
  const latestVersion = Math.max(
    1,
    ...(pins.data ?? []).map((pin) => pin.versionNo)
  );
  const numbers = pinNumbers(pins.data ?? []);
  const markers = shown.map((pin) => ({
    index: numbers.get(pin.id) ?? 0,
    x: pin.x,
    y: pin.y,
    resolved: pin.status !== 'OPEN',
    kind: pin.authorKind === 'AI' ? ('AI' as const) : ('TEACHER' as const),
    onClick: () => setSelected(pin.id),
  }));
  const withDraft = draft
    ? [
        ...markers,
        {
          index: Math.max(0, ...numbers.values()) + 1,
          x: draft.x,
          y: draft.y,
          resolved: false,
          kind: 'TEACHER' as const,
        },
      ]
    : markers;

  const submit = () => {
    const trimmed = body.trim();
    if (!draft || !trimmed) return;
    mutations.add.mutate(
      { versionNo: latestVersion, x: draft.x, y: draft.y, body: trimmed },
      {
        onSuccess: () => {
          setBody('');
          setDraft(null);
        },
      }
    );
  };

  return (
    <li
      ref={itemRef}
      className="gap-content-gap flex flex-col"
      data-testid="teacher-note-page"
    >
      {page.viewUrl && (
        <PinOverlay
          pins={withDraft}
          onImageTap={(x, y) => setDraft({ x, y })}
        >
          <TeacherHandwritingLayer handwriting={handwriting}>
            <Image
              src={page.viewUrl}
              alt={`${page.position}쪽`}
              width={1200}
              height={1600}
              unoptimized
              className="rounded-card border-line-line1 h-auto w-full border bg-white"
            />
          </TeacherHandwritingLayer>
        </PinOverlay>
      )}
      {handwriting.failed && (
        <TeacherHandwritingError retry={handwriting.retry} />
      )}
      {draft && (
        <div
          className="gap-inline-gap flex"
          data-testid="pin-composer"
        >
          <Input
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="이 자리에 남길 핀"
            aria-label="핀 내용"
          />
          <Button
            disabled={!body.trim() || mutations.add.isPending}
            onClick={submit}
          >
            핀 꽂기
          </Button>
          <Button
            variant="outlined"
            onClick={() => {
              setDraft(null);
              setBody('');
            }}
          >
            취소
          </Button>
        </div>
      )}
      {!draft && shown.length === 0 && (
        <p className="font-body2-normal text-gray-9">
          그림을 눌러 핀을 꽂아 보세요
        </p>
      )}
      {listed.length > 0 && (
        <ol
          className="gap-row-gap flex flex-col"
          aria-label={`${page.position}쪽 핀 목록`}
        >
          {listed.map((pin) => (
            <li
              key={pin.id}
              data-testid="pin-row"
              data-pin-id={pin.id}
              className={cn(
                'rounded-button p-content-gap gap-content-gap font-body2-normal flex items-center',
                selected === pin.id ? 'bg-orange-3' : 'bg-orange-1',
                pin.status === 'RESOLVED' || pin.status === 'HIDDEN'
                  ? 'text-gray-9'
                  : 'text-orange-11'
              )}
            >
              <b>{pin.authorKind === 'AI' ? 'AI' : numbers.get(pin.id)}</b>
              <span className="min-w-0 flex-1">
                <PinAuthorBadge pin={pin} />
                <span className="block">{pin.body}</span>
              </span>
              {pin.status === 'HIDDEN' ? (
                <>
                  <span className="font-caption-heading shrink-0">거둠</span>
                  <Button
                    variant="ghost"
                    onClick={() =>
                      mutations.update.mutate({ pinId: pin.id, status: 'OPEN' })
                    }
                  >
                    다시 꽂기
                  </Button>
                </>
              ) : pin.status === 'RESOLVED' ? (
                <span className="font-caption-heading shrink-0">해결됨</span>
              ) : (
                pin.authorKind === 'TEACHER' && (
                  <Button
                    variant="ghost"
                    onClick={() =>
                      mutations.update.mutate({
                        pinId: pin.id,
                        status: 'RESOLVED',
                      })
                    }
                  >
                    해결로 표시
                  </Button>
                )
              )}
              {pin.status !== 'HIDDEN' && isMine(pin) && (
                <Button
                  variant="ghost"
                  onClick={() =>
                    mutations.update.mutate({ pinId: pin.id, status: 'HIDDEN' })
                  }
                >
                  거두기
                </Button>
              )}
            </li>
          ))}
        </ol>
      )}
    </li>
  );
};

export const TeacherNotePages = ({ pages }: { pages: NotePage[] }) => (
  <ol className="gap-block-gap flex min-w-0 flex-col">
    {pages.map((page) => (
      <TeacherPage
        key={page.pageId}
        page={page}
      />
    ))}
  </ol>
);
