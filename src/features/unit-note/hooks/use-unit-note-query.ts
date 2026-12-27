'use client';

import { useRouter } from 'next/navigation';

import {
  type AppendUnitNotePagesPayload,
  type UnitNoteLibrary,
  type UpdateUnitNotePagePayload,
  repository,
  unitNoteKeys,
} from '@/entities/unit-note';
import { PRIVATE, PUBLIC } from '@/shared/constants/route';
import {
  followApiError,
  handleApiError,
} from '@/shared/lib/errors/error-handler';
import { classifyUnitNoteError } from '@/shared/lib/errors/errors';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

const ERROR_REDIRECT_DELAY_MS = 1500;

export const useUnitNoteLibraryQuery = () =>
  useQuery({
    queryKey: unitNoteKeys.library(),
    queryFn: () => repository.getLibrary(),
  });

export const useUnitNoteDetailQuery = (nodeId: number) =>
  useQuery({
    queryKey: unitNoteKeys.detail(nodeId),
    queryFn: () => repository.getLibrary(nodeId),
    enabled: nodeId > 0,
  });

const useUnitNoteMutationError = () => {
  const router = useRouter();
  return (error: unknown, { ownNotice = false } = {}) => {
    // 직접 안내하는 화면에는 토스트를 더하지 않고 이동만 한다(쓴 것은 화면이 이 기기에 남긴다).
    const report = ownNotice ? followApiError : handleApiError;
    report(error, classifyUnitNoteError, {
      onContext: () =>
        setTimeout(
          () => router.replace(PRIVATE.DASHBOARD.UNIT_NOTES),
          ERROR_REDIRECT_DELAY_MS
        ),
      onAuth: () =>
        setTimeout(
          () => router.replace(PUBLIC.CORE.LOGIN),
          ERROR_REDIRECT_DELAY_MS
        ),
    });
  };
};

export const useAppendUnitNotePages = (
  nodeId: number,
  { ownNotice = false }: { ownNotice?: boolean } = {}
) => {
  const queryClient = useQueryClient();
  const handleError = useUnitNoteMutationError();
  return useMutation({
    mutationFn: (input: AppendUnitNotePagesPayload) =>
      repository.appendPages(nodeId, input, { ownNotice }),
    // 목록 전체 다시 읽기를 기다리지 않는다(저장 뒤 화면 이동이 그 응답 시간만큼 늦어졌다). 서버가 돌려준 library 로 바로 이어 간다.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: unitNoteKeys.all });
    },
    onError: (error) => handleError(error, { ownNotice }),
  });
};

export const useUpdateUnitNotePage = (nodeId: number) => {
  const queryClient = useQueryClient();
  const handleError = useUnitNoteMutationError();
  return useMutation({
    mutationFn: ({
      pageId,
      input,
    }: {
      pageId: number;
      input: UpdateUnitNotePagePayload;
    }) => repository.updatePage(nodeId, pageId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: unitNoteKeys.all });
    },
    onError: (error) => handleError(error),
  });
};

export const useDeleteUnitNotePage = (nodeId: number) => {
  const queryClient = useQueryClient();
  const handleError = useUnitNoteMutationError();
  return useMutation({
    mutationFn: (pageId: number) => repository.deletePage(nodeId, pageId),
    onSuccess: async (_, pageId) => {
      // 다른 삭제가 다시 받기를 끊으면 지운 쪽이 목록에 남아 다시 눌린다. 먼저 뺀다.
      queryClient.setQueryData<UnitNoteLibrary>(
        unitNoteKeys.detail(nodeId),
        (current) =>
          current?.detail
            ? {
                ...current,
                detail: {
                  ...current.detail,
                  pages: current.detail.pages.filter(
                    (page) => page.pageId !== pageId
                  ),
                },
              }
            : current
      );
      await queryClient.invalidateQueries({ queryKey: unitNoteKeys.all });
    },
    onError: (error) => handleError(error),
  });
};

/** A124: 노트 제목 자동 저장. 서버가 돌려준 제목으로 상세 캐시를 바로 맞춘다(다시 읽지 않는다). */
export const useRenameUnitNote = (
  nodeId: number,
  { ownNotice = false }: { ownNotice?: boolean } = {}
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (title: string) =>
      repository.renameNote(nodeId, title, { ownNotice }),
    onSuccess: (saved) => {
      queryClient.setQueryData(
        unitNoteKeys.detail(nodeId),
        (current: UnitNoteLibrary | undefined) =>
          current?.detail
            ? { ...current, detail: { ...current.detail, title: saved } }
            : current
      );
    },
  });
};
