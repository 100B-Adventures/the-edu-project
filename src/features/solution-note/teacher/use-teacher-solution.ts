import { useRef, useState } from 'react';

import {
  type SolutionPin,
  type TeacherSolutionPinInput,
  teacherSolutionRepository,
} from '@/entities/solution-note';
import { showBottomToast } from '@/shared/components/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

const keys = {
  detail: (studentId: number, noteId: number) =>
    ['teacher-solution', studentId, noteId] as const,
  pins: (noteId: number, versionNo: number) =>
    ['teacher-solution-pins', noteId, versionNo] as const,
};

export const httpStatus = (error: unknown) =>
  (error as { response?: { status?: number } } | null)?.response?.status;

export type Draft = { x: number; y: number };
export type SaveState = 'idle' | 'busy' | 'error' | 'gone';
export type StatusFailure = { pinId: number; status: 'OPEN' | 'HIDDEN' };

const BLOCKED = '쓰던 핀을 먼저 꽂거나 취소해 주세요';

/** 선생님 풀이 화면의 상태: 보고 있는 판, 찍은 자리와 쓰는 글, 열린 핀, 거두기. */
export const useTeacherSolution = (
  studentId: number,
  noteId: number,
  urlVersion: number | undefined
) => {
  const client = useQueryClient();
  const detail = useQuery({
    queryKey: keys.detail(studentId, noteId),
    queryFn: () => teacherSolutionRepository.getDetail(studentId, noteId),
    // 쓰는 중에 화면이 스스로 바뀌면 글을 잃는다.
    refetchOnWindowFocus: false,
    retry: false,
  });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [text, setText] = useState('');
  const [openId, setOpenId] = useState<number | null>(null);
  const [save, setSave] = useState<SaveState>('idle');
  const [movedFrom, setMovedFrom] = useState<number | null>(null);
  const [failure, setFailure] = useState<StatusFailure | null>(null);
  const pinned = useRef<number | null>(null);
  const saving = useRef(false);
  /** 응답을 처리하는 동안 새로 찍은 자리가 있는지 본다. */
  const placed = useRef(false);

  const data = detail.data;
  // 찍은 자리가 있는 동안은 선생님이 보고 찍은 판에 머문다.
  if (data && (!draft || pinned.current === null)) {
    pinned.current = data.currentVersionNo;
  }
  const current = data?.currentVersionNo;
  const viewed = urlVersion ?? pinned.current ?? current;
  const old = viewed !== undefined && current !== undefined && viewed < current;

  const pins = useQuery({
    queryKey: keys.pins(noteId, viewed ?? 0),
    queryFn: () => teacherSolutionRepository.getPins(noteId, viewed!),
    enabled: viewed !== undefined,
    retry: false,
  });

  const refreshPins = (versionNo: number) =>
    Promise.all([
      client.invalidateQueries({ queryKey: keys.pins(noteId, versionNo) }),
      client.invalidateQueries({ queryKey: ['shell'] }),
    ]);

  const add = useMutation({
    mutationFn: (input: TeacherSolutionPinInput) =>
      teacherSolutionRepository.addPin(noteId, input),
  });
  const change = useMutation({
    mutationFn: (input: StatusFailure & { versionNo: number }) =>
      teacherSolutionRepository.updatePin(
        noteId,
        input.versionNo,
        input.pinId,
        input.status
      ),
  });

  const clearDraft = () => {
    placed.current = false;
    setDraft(null);
    setText('');
    setSave('idle');
  };

  const writing = draft !== null && text.trim() !== '';

  const place = (next: Draft) => {
    if (saving.current) return;
    setOpenId(null);
    setSave((now) => (now === 'gone' ? now : 'idle'));
    placed.current = true;
    setDraft(next);
  };

  const toggle = (pinId: number) => {
    if (writing) {
      showBottomToast(BLOCKED);
      return false;
    }
    placed.current = false;
    setDraft(null);
    setOpenId((now) => (now === pinId ? null : pinId));
    return true;
  };

  const submit = () => {
    const body = text.trim();
    if (!draft || !body || saving.current || viewed === undefined) return;
    saving.current = true;
    setSave('busy');
    const versionNo = viewed;
    add.mutate(
      { versionNo, x: draft.x, y: draft.y, body },
      {
        onSuccess: async (pin) => {
          // 다시 받기를 기다리지 않고 먼저 비운다. 남겨 두면 같은 글을 또 꽂거나, 뒤늦게 비우며 새 자리를 지운다.
          clearDraft();
          setOpenId(pin.id);
          client.setQueryData<SolutionPin[]>(
            keys.pins(noteId, versionNo),
            (list) =>
              list && !list.some((item) => item.id === pin.id)
                ? [...list, pin]
                : list
          );
          showBottomToast(
            `핀을 꽂았어요 · ${data?.studentName || '학생'}에게 알림이 갔어요`
          );
          await refreshPins(versionNo);
          const fresh = await detail.refetch();
          const latest = fresh.data?.currentVersionNo;
          // 그새 새 자리를 찍었으면 그 판에 머문다.
          if (latest !== undefined && latest > versionNo && !placed.current) {
            pinned.current = latest;
            setOpenId(null);
            setMovedFrom(versionNo);
          }
        },
        onError: (error) =>
          setSave(httpStatus(error) === 403 ? 'gone' : 'error'),
        onSettled: () => {
          saving.current = false;
        },
      }
    );
  };

  const setStatus = (pinId: number, status: 'OPEN' | 'HIDDEN') => {
    if (viewed === undefined || change.isPending) return;
    setFailure(null);
    change.mutate(
      { pinId, status, versionNo: viewed },
      {
        onSuccess: async () => {
          if (status === 'HIDDEN') setOpenId(null);
          await refreshPins(viewed);
          await client.invalidateQueries({
            queryKey: keys.detail(studentId, noteId),
          });
        },
        onError: () => setFailure({ pinId, status }),
      }
    );
  };

  /** 다른 판으로 옮길 때 앞 판의 자리와 열린 칸을 비운다. */
  const leaveVersion = () => {
    clearDraft();
    setOpenId(null);
    setMovedFrom(null);
    setFailure(null);
  };

  return {
    detail,
    pins,
    viewed,
    old,
    draft,
    text,
    setText,
    writing,
    openId,
    close: () => {
      setOpenId(null);
      clearDraft();
    },
    save,
    submit,
    place,
    toggle,
    setStatus,
    failure,
    statusBusy: change.isPending,
    movedFrom,
    leaveVersion,
  };
};

export type TeacherSolutionState = ReturnType<typeof useTeacherSolution>;
