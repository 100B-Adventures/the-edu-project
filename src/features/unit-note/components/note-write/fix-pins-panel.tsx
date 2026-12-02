'use client';

import { useEffect, useState } from 'react';

import Image from 'next/image';

import { PinOverlay } from '@/features/note-pin/ui/pin-overlay';
import { useNotePins } from '@/features/unit-note/hooks/use-note-collaboration';
import { useUnitNoteDetailQuery } from '@/features/unit-note/hooks/use-unit-note-query';
import { pinNumbers } from '@/features/unit-note/lib/pin-numbers';
import { Button } from '@/shared/components/ui/button';

const WIDE_PX = 834;

/**
 * 쓰기 화면의 '고칠 핀' 참조(오케스트레이터 지시): 원래 노트 그림과 안 고친 핀의 번호·글을 같이 보인다.
 * 넓은 화면은 펼쳐 두고, 좁은 화면(390)은 접어 둔 채 눌러 연다. 핀이 없으면 그리지 않는다.
 */
export const FixPinsPanel = ({
  nodeId,
  pageId,
}: {
  nodeId: number;
  pageId: number;
}) => {
  const pins = useNotePins(pageId, 'student');
  const detail = useUnitNoteDetailQuery(nodeId);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(window.innerWidth >= WIDE_PX);
  }, []);

  // 번호 있는 선생님 핀을 앞에 둔다(그림 위 표식 번호와 같은 순서).
  const numbersFirst = pinNumbers(pins.data ?? []);
  const openPins = (pins.data ?? [])
    .filter((pin) => pin.status === 'OPEN')
    .sort(
      (a, b) =>
        (numbersFirst.get(a.id) ?? Number.MAX_SAFE_INTEGER) -
          (numbersFirst.get(b.id) ?? Number.MAX_SAFE_INTEGER) || a.id - b.id
    );
  if (openPins.length === 0) return null;
  const numbers = numbersFirst;
  const teacherMarkers = (pins.data ?? [])
    .filter((pin) => pin.authorKind === 'TEACHER' || pin.authorKind === 'AI')
    .map((pin) => ({
      index: numbers.get(pin.id) ?? 0,
      x: pin.x,
      y: pin.y,
      resolved: pin.status !== 'OPEN',
      kind: pin.authorKind as 'TEACHER' | 'AI',
    }));
  const page = detail.data?.detail?.pages.find(
    (item) => item.pageId === pageId
  );

  return (
    <section
      aria-label="고칠 핀"
      data-testid="fix-pins-panel"
      className="border-line-line1 rounded-card p-card-pad gap-content-gap flex flex-col border bg-white"
    >
      <Button
        type="button"
        variant="unstyled"
        aria-expanded={open}
        aria-controls="fix-pins-body"
        onClick={() => setOpen((value) => !value)}
        className="min-h-touch-min font-body1-heading text-gray-12 flex items-center justify-between text-left"
      >
        <span>고칠 핀 {openPins.length}</span>
        <span className="font-caption-normal text-gray-9">
          {open ? '접기' : '원래 노트와 함께 보기'}
        </span>
      </Button>
      {open && (
        <div
          id="fix-pins-body"
          className="gap-content-gap tablet:grid-cols-2 grid grid-cols-1"
        >
          {page?.viewUrl && (
            <div
              data-testid="fix-pins-image"
              className="relative"
            >
              <PinOverlay pins={teacherMarkers}>
                <Image
                  src={page.viewUrl}
                  alt={`고칠 노트 ${page.position}쪽`}
                  width={1200}
                  height={1600}
                  unoptimized
                  className="rounded-card border-line-line1 h-auto w-full border bg-white"
                />
              </PinOverlay>
            </div>
          )}
          <ol className="gap-inline-gap flex max-h-72 flex-col overflow-y-auto">
            {openPins.map((pin) => (
              <li
                key={pin.id}
                className="bg-orange-1 rounded-button p-content-gap font-body2-normal text-orange-11 gap-inline-gap flex"
              >
                <b className="font-body2-heading">
                  {pin.authorKind === 'AI'
                    ? 'AI'
                    : (numbers.get(pin.id) ?? '·')}
                </b>
                <span>{pin.body}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
};
