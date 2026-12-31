import { useEffect, useRef, useState } from 'react';

import {
  type SolutionNoteDetail,
  type SolutionPin,
  solutionNoteKeys,
  solutionNoteRepository,
} from '@/entities/solution-note';
import { useQueries } from '@tanstack/react-query';

import { firstOpenPin, numberPins, shownPins } from './pin-model';

type Args = {
  solutionNoteId: number;
  detail: SolutionNoteDetail | undefined;
  /** 받은 것·할 일·알림이 가리킨 판과 핀(주소 versionNo·pinId) */
  linkVersionNo?: number;
  linkPinId?: number;
};

export type SolutionPins = ReturnType<typeof useSolutionPins>;

/**
 * 풀이노트 핀 상태. 지금 풀이의 핀과, 고치기 전 풀이에 남은 핀을 따로 읽는다.
 * 핀 조회는 화면의 다른 일(고치기·저장·해설)과 떨어져 있어 실패해도 그것들은 그대로 된다.
 */
export const useSolutionPins = ({
  solutionNoteId,
  detail,
  linkVersionNo,
  linkPinId,
}: Args) => {
  const current = detail?.currentVersionNo;
  // 판 기록이 비어 있는 옛 풀이에도 핀은 지금 판 번호에 달려 있다. 지금 판은 목록에 없어도 읽는다.
  const versionNos = [
    ...new Set([
      ...(detail?.versions ?? []).map((version) => version.versionNo),
      ...(current === undefined ? [] : [current]),
    ]),
  ].filter((versionNo) => current !== undefined && versionNo <= current);
  const versionOf = (versionNo: number) =>
    detail?.versions.find((version) => version.versionNo === versionNo);
  const pinQuery = (versionNo: number) => ({
    queryKey: solutionNoteKeys.pins(solutionNoteId, versionNo),
    queryFn: () => solutionNoteRepository.getPins(solutionNoteId, versionNo),
    retry: false,
  });
  // 지금 판과 주소가 가리킨 판을 먼저 읽고, 옛 판은 그 뒤에 읽는다(판이 많아도 화면의 핀이 늦지 않게).
  const firstNos = versionNos.filter(
    (versionNo) => versionNo === current || versionNo === linkVersionNo
  );
  const laterNos = versionNos.filter(
    (versionNo) => !firstNos.includes(versionNo)
  );
  const firstQueries = useQueries({
    queries: firstNos.map((versionNo) => ({
      ...pinQuery(versionNo),
      // 알림을 눌러 다시 들어오면 방금 꽂힌 핀이 있어야 한다.
      refetchOnMount: 'always' as const,
    })),
  });
  const firstSettled = firstQueries.every((query) => query.isFetched);
  const laterQueries = useQueries({
    queries: laterNos.map((versionNo) => ({
      ...pinQuery(versionNo),
      enabled: firstSettled,
      // 옛 판은 다시 들어올 때마다 모두 다시 읽지 않는다.
      refetchOnMount: false,
      refetchOnWindowFocus: false,
    })),
  });
  const queryOf = (versionNo: number | undefined) => {
    if (versionNo === undefined) return undefined;
    const first = firstNos.indexOf(versionNo);
    return first >= 0
      ? firstQueries[first]
      : laterQueries[laterNos.indexOf(versionNo)];
  };
  const currentQuery = queryOf(current);
  const currentPins = shownPins(currentQuery?.data);

  // 고치기 전 풀이 가운데 안 고친 핀이 남은 가장 새 것
  const leftover = versionNos
    .map((versionNo) => ({
      versionNo,
      open: shownPins(queryOf(versionNo)?.data).filter(
        (pin) => pin.status === 'OPEN'
      ).length,
    }))
    .filter((entry) => entry.versionNo !== current && entry.open > 0)
    .sort((a, b) => b.versionNo - a.versionNo)[0];

  const [oldVersionNo, setOldVersionNo] = useState<number | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [off, setOff] = useState(false);

  // 고친 풀이를 저장해 지금 풀이가 바뀌면 열어 둔 핀과 옛 풀이 보기를 닫는다.
  const seenCurrent = useRef(current);
  useEffect(() => {
    if (seenCurrent.current !== undefined && seenCurrent.current !== current) {
      setOldVersionNo(null);
      setOpenId(null);
    }
    seenCurrent.current = current;
  }, [current]);

  // 주소의 핀은 그 판의 핀을 읽은 뒤 한 번만 연다. 자료에 없으면(보는 중에 새로 꽂힌 핀) 한 번 다시 읽고 판단한다.
  // 다시 읽은 뒤에도 없으면(지워지거나 숨겨진 핀) 아무것도 열지 않는다. 조회가 실패했으면 다시 불러온 뒤에 연다.
  const wanted =
    linkPinId === undefined ? null : `${linkVersionNo ?? ''}:${linkPinId}`;
  const applied = useRef<string | null>(null);
  const reread = useRef<string | null>(null);
  const targetVersion = linkVersionNo ?? current;
  const targetQuery = queryOf(targetVersion);
  useEffect(() => {
    if (wanted === null || applied.current === wanted) return;
    if (!targetQuery?.isFetchedAfterMount || targetQuery.isFetching) return;
    if (!shownPins(targetQuery.data).some((pin) => pin.id === linkPinId)) {
      if (targetQuery.isError) return;
      if (reread.current !== wanted) {
        reread.current = wanted;
        void targetQuery.refetch();
        return;
      }
      applied.current = wanted;
      return;
    }
    applied.current = wanted;
    setOff(false);
    setOldVersionNo(targetVersion === current ? null : (targetVersion ?? null));
    setOpenId(linkPinId ?? null);
  }, [wanted, targetQuery, targetVersion, current, linkPinId]);

  const viewingOld = oldVersionNo !== null && versionNos.includes(oldVersionNo);
  const oldVersion =
    viewingOld && oldVersionNo !== null ? versionOf(oldVersionNo) : null;
  const pins: SolutionPin[] = viewingOld
    ? shownPins(queryOf(oldVersionNo ?? undefined)?.data)
    : currentPins;

  const open = (id: number) => {
    setOff(false);
    setOpenId(id);
  };

  return {
    pins,
    numbers: numberPins(pins),
    openId: off ? null : openId,
    off,
    oldVersion,
    /** 지금 풀이를 볼 때만: 고치기 전 풀이에 남은 핀 */
    leftover: viewingOld ? undefined : leftover,
    failed: !viewingOld && Boolean(currentQuery?.isError),
    noteId: solutionNoteId,
    paperPhotos: detail?.paperPhotos,
    currentPng: detail?.versions.find(
      (version) => version.versionNo === current
    )?.pngUrl,
    open,
    openFirst: () => {
      const first = firstOpenPin(pins);
      if (first) open(first.id);
    },
    toggle: (id: number) => setOpenId((now) => (now === id ? null : id)),
    close: () => setOpenId(null),
    toggleOff: () => {
      setOpenId(null);
      setOff((value) => !value);
    },
    showOld: () => {
      setOpenId(null);
      setOldVersionNo(leftover?.versionNo ?? null);
    },
    showCurrent: () => {
      setOpenId(null);
      setOldVersionNo(null);
    },
    retry: () => void currentQuery?.refetch(),
  };
};
