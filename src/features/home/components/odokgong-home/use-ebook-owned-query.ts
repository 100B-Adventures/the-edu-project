import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { useQuery } from '@tanstack/react-query';

/**
 * 로그인 학생이 가진 전자책(서재). 첫 진입 안내 창과 첫 칸 버튼이 같은 조회를 함께 쓴다.
 * 로그인 학생 화면에서만 부른다(비회원이 부르면 401).
 */
export const useEbookOwnedQuery = () =>
  useQuery({
    queryKey: ['home', 'ebook-owned'],
    queryFn: () => slice3Repository.library(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
