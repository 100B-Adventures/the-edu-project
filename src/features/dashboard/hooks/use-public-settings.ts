import { api } from '@/shared/api';
import { unwrapEnvelope } from '@/shared/lib/api-utils';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';

/**
 * 마이페이지 "공개" 토글(시안 t.tmy·day.me): 내 노트 커뮤니티 공개, 레벨 표시.
 * 서버 GET/PUT /members/public-settings. 저장된 줄이 없으면 서버가 기본값(내 노트 꺼짐·레벨 표시 켜짐)을 준다.
 */
const schema = z.object({
  notePublic: z.boolean(),
  levelVisible: z.boolean(),
});

export type PublicSettings = z.infer<typeof schema>;
export type PublicSettingPatch = Partial<PublicSettings>;

/** 서버가 저장된 줄이 없을 때 주는 기본값과 같다(PublicSettingResponse.defaults). 불러오는 중·실패 때 이 값으로 그린다. */
export const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  notePublic: false,
  levelVisible: true,
};

const KEY = ['members', 'public-settings'] as const;

export const usePublicSettings = () =>
  useQuery({
    queryKey: KEY,
    queryFn: async () => {
      const response = await api.private.get('/members/public-settings');
      return unwrapEnvelope(response, schema);
    },
  });

/** 눌리는 즉시 켜고 끄고(낙관적), 저장이 실패하면 되돌린다. */
export const useUpdatePublicSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (patch: PublicSettingPatch) => {
      const response = await api.private.put('/members/public-settings', patch);
      return unwrapEnvelope(response, schema);
    },
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: KEY });
      const previous = queryClient.getQueryData<PublicSettings>(KEY);
      queryClient.setQueryData<PublicSettings>(KEY, (old) => ({
        ...DEFAULT_PUBLIC_SETTINGS,
        ...old,
        ...patch,
      }));
      return { previous };
    },
    onError: (_error, _patch, context) => {
      if (context?.previous) queryClient.setQueryData(KEY, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
};
