'use client';

import { useEffect, useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import {
  type ReceivedJoinRequest,
  joinRequestRepository,
} from '@/entities/study-room';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { rememberJustConnected } from '../model/just-connected';
import {
  RECEIVED_MESSAGES,
  toAcceptFailure,
  toRejectFailure,
} from '../model/received-request';

export type CardState = {
  phase:
    | 'idle'
    | 'accepting'
    | 'rejecting'
    | 'rejected'
    | 'cancelled'
    | 'expired';
  error?: string;
};

type Entry = CardState & { request: ReceivedJoinRequest; index: number };

export const receivedRequestsKey = (memberId: number) =>
  ['student', 'joinRequests', 'received', memberId] as const;

/** 회원마다 따로 쓴다. 회원이 바뀌면 부르는 쪽이 key 로 다시 만든다. */
export const useReceivedRequests = (memberId: number) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const queryKey = receivedRequestsKey(memberId);
  const query = useQuery({
    queryKey,
    queryFn: () => joinRequestRepository.received(),
    // 알림을 눌러 다시 들어온 경우에도 지금 목록을 보인다.
    refetchOnMount: 'always',
    retry: false,
  });
  const [entries, setEntries] = useState<Record<number, Entry>>({});
  const [hidden, setHidden] = useState<number[]>([]);
  /** 화면이 다시 그려지기 전의 두 번째 누름을 막는다. */
  const inFlight = useRef(new Set<number>());
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const serverItems = query.data ?? [];
  const items = [...serverItems];
  Object.values(entries)
    .filter(
      (entry) =>
        entry.phase !== 'idle' &&
        !serverItems.some((item) => item.id === entry.request.id)
    )
    .sort((a, b) => a.index - b.index)
    .forEach((entry) => items.splice(entry.index, 0, entry.request));
  const visible = items.filter((item) => !hidden.includes(item.id));

  const put = (request: ReceivedJoinRequest, state: CardState) =>
    setEntries((current) => ({
      ...current,
      [request.id]: {
        ...state,
        request,
        index:
          current[request.id]?.index ??
          Math.max(
            items.findIndex((item) => item.id === request.id),
            0
          ),
      },
    }));

  const dismiss = (requestId: number) => {
    setHidden((current) => [...current, requestId]);
    setEntries((current) => {
      const next = { ...current };
      delete next[requestId];
      return next;
    });
  };

  const drop = (requestId: number) => {
    dismiss(requestId);
    void queryClient.invalidateQueries({ queryKey });
  };

  const connected = (request: ReceivedJoinRequest, studyRoomId: number) => {
    rememberJustConnected({
      memberId,
      studyRoomId,
      teacherName: request.teacherName,
    });
    // 수업 목록·알림이 연결 전 값으로 남지 않게 한다.
    void queryClient.invalidateQueries();
    router.push(`/study-rooms/${studyRoomId}/lesson`);
  };

  const accept = async (request: ReceivedJoinRequest) => {
    if (inFlight.current.has(request.id)) return;
    inFlight.current.add(request.id);
    put(request, { phase: 'accepting' });
    try {
      const accepted = await joinRequestRepository.accept(request.id);
      // 화면을 떠났거나 회원이 바뀐 뒤 늦게 온 응답으로는 옮기지 않는다.
      if (!alive.current) return;
      if (accepted.result === 'ROOM_FULL') {
        put(request, { phase: 'idle', error: RECEIVED_MESSAGES.full });
        inFlight.current.delete(request.id);
        return;
      }
      // 옮겨 가는 동안 단추는 잠긴 채로 둔다.
      connected(request, accepted.studyRoomId);
    } catch (error) {
      if (!alive.current) return;
      const failure = toAcceptFailure(error);
      if (failure.type === 'connected') {
        connected(request, request.studyRoomId);
        return;
      }
      if (failure.type === 'gone') drop(request.id);
      else if (failure.type === 'closed-out')
        put(request, { phase: failure.phase });
      else put(request, { phase: 'idle', error: failure.message });
      inFlight.current.delete(request.id);
    }
  };

  const reject = async (request: ReceivedJoinRequest) => {
    if (inFlight.current.has(request.id)) return;
    inFlight.current.add(request.id);
    put(request, { phase: 'rejecting' });
    try {
      await joinRequestRepository.reject(request.id);
      if (alive.current) {
        put(request, { phase: 'rejected' });
        // 다섯 건까지만 오므로 다시 읽어야 다음 요청이 올라온다.
        void queryClient.invalidateQueries({ queryKey });
      }
    } catch (error) {
      if (!alive.current) return;
      const message = toRejectFailure(error);
      if (message === null) drop(request.id);
      else put(request, { phase: 'idle', error: message });
    }
    inFlight.current.delete(request.id);
  };

  return {
    items: visible,
    stateOf: (requestId: number): CardState =>
      entries[requestId] ?? { phase: 'idle' },
    loadFailed: query.isError && visible.length === 0,
    reload: () => void query.refetch(),
    accept,
    reject,
    dismiss,
  };
};
