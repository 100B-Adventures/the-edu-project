import { shellKeys, shellRepository } from '@/entities/shell';
import { useHydrated } from '@/shared/hooks/use-hydrated';
import { useQuery } from '@tanstack/react-query';

const FIVE_MINUTES = 1000 * 60 * 5;

/** N1: 학생 트랙과 대표 방. 학생일 때만 읽고, 한 번 읽으면 5분 쓴다(틀이 화면마다 다시 읽지 않게). */
export const useShellTrackQuery = (
  enabled: boolean,
  /** 저장된 답이 있어도 화면에 들어올 때 다시 묻는다(방금 참여한 수업이 빠진 답을 믿지 않는다). */
  { fresh = false }: { fresh?: boolean } = {}
) => {
  const query = useQuery({
    queryKey: shellKeys.track(),
    queryFn: shellRepository.getTrack,
    enabled,
    staleTime: FIVE_MINUTES,
    ...(fresh && { refetchOnMount: 'always' as const }),
  });
  // 서버 HTML 은 트랙 없이 그려진다(부제·방 항목). 하이드레이션 첫 렌더는 서버와 같게 비워 둔다.
  const hydrated = useHydrated();
  // 이 훅은 조회 상태 전체를 그대로 돌려줘야 해서 펼친다(필드 몇 개만 읽는 호출은 없다).
  // eslint-disable-next-line @tanstack/query/no-rest-destructuring
  return hydrated ? query : { ...query, data: undefined };
};
