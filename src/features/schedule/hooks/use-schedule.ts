import { toast } from 'react-toastify';

import {
  type BlockInput,
  type YearEventInput,
  scheduleApi,
} from '@/features/schedule/api/schedule-api';
import { isGloballyNotified } from '@/shared/lib/is-globally-notified';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

type Schedule = Awaited<ReturnType<typeof scheduleApi.getSchedule>>;

export const scheduleKeys = {
  week: (from: string, to: string) => ['schedule', from, to] as const,
  year: (from: string, to: string) => ['year-events', from, to] as const,
};

export const useScheduleQuery = (from: string, to: string) =>
  useQuery({
    queryKey: scheduleKeys.week(from, to),
    queryFn: () => scheduleApi.getSchedule(from, to),
  });

export const useYearEventsQuery = (from: string, to: string) =>
  useQuery({
    queryKey: scheduleKeys.year(from, to),
    queryFn: () => scheduleApi.getYearEvents(from, to),
  });

export const useScheduleMutations = () => {
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['schedule'] });
  return {
    create: useMutation({
      mutationFn: scheduleApi.createBlock,
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: number; input: BlockInput }) =>
        scheduleApi.updateBlock(id, input),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: scheduleApi.deleteBlock,
      // 다시 받기 전에 지운 것을 뺀다. 다음 삭제가 다시 받기를 끊어도 다시 눌리지 않는다.
      onSuccess: async (_result, id) => {
        await queryClient.cancelQueries({ queryKey: ['schedule'] });
        queryClient.setQueriesData<Schedule>(
          { queryKey: ['schedule'] },
          (schedule) =>
            schedule && {
              ...schedule,
              blocks: schedule.blocks.filter((block) => block.id !== id),
            }
        );
        return refresh();
      },
      onError: (error) => {
        if (isGloballyNotified(error)) return;
        toast.error('일정을 삭제하지 못했어요. 잠시 뒤 다시 해 주세요.');
      },
    }),
  };
};

export const useYearEventMutations = () => {
  const queryClient = useQueryClient();
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['year-events'] });
  return {
    create: useMutation({
      mutationFn: scheduleApi.createYearEvent,
      onSuccess: refresh,
    }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: number; input: YearEventInput }) =>
        scheduleApi.updateYearEvent(id, input),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: scheduleApi.deleteYearEvent,
      onSuccess: refresh,
    }),
  };
};
