import { useEffect, useRef, useState } from 'react';

import {
  closeAiPin,
  useAiPinOpen,
} from '@/features/unit-note/lib/ai-pin-store';

type Pin = { id: number; authorKind: string };

/**
 * 펼친 선생님 핀 말풍선. 선생님 말풍선과 AI 말풍선은 같은 그림 위에 뜨므로 한쪽을 열면 다른 쪽을 닫는다.
 * `openAll`(?pins=open)은 핀이 들어오면 선생님 말풍선을 모두 연다(한 번만).
 */
export const useOpenTeacherPins = ({
  pageId,
  pins,
  initialPinId,
  openAll,
}: {
  pageId: number;
  pins: readonly Pin[] | undefined;
  initialPinId?: number;
  openAll: boolean;
}) => {
  const [openIds, setOpenIds] = useState<number[]>(
    initialPinId === undefined ? [] : [initialPinId]
  );
  // 화면이 떠 있는 채 다른 핀 알림을 누르면 그 핀도 펼친다.
  useEffect(() => {
    if (initialPinId === undefined) return;
    setOpenIds((current) =>
      current.includes(initialPinId) ? current : [initialPinId]
    );
  }, [initialPinId]);
  const openedAll = useRef(false);
  useEffect(() => {
    if (!openAll || openedAll.current || !pins) return;
    openedAll.current = true;
    setOpenIds(
      pins.filter((pin) => pin.authorKind === 'TEACHER').map((pin) => pin.id)
    );
  }, [openAll, pins]);
  const aiOpen = useAiPinOpen(pageId);
  useEffect(() => {
    if (aiOpen) setOpenIds([]);
  }, [aiOpen]);
  const toggle = (id: number) => {
    closeAiPin();
    setOpenIds((current) =>
      current.includes(id)
        ? current.filter((other) => other !== id)
        : [...current, id]
    );
  };
  return { openIds, toggle };
};
