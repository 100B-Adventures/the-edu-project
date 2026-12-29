import {
  ColumnPage,
  ColumnSortOption,
  columnKeys,
  repository,
} from '@/entities/column';
import { COLUMN_PAGE_SIZE } from '@/features/community/column/list-params';
import { useQuery } from '@tanstack/react-query';

const PAGE_SIZE = COLUMN_PAGE_SIZE;

/**
 * [GET] 칼럼 목록 조회
 */
export const useColumnList = (
  params: { page: number; sort: ColumnSortOption },
  initialData?: ColumnPage
) =>
  useQuery({
    queryKey: columnKeys.list({ ...params, size: PAGE_SIZE }),
    queryFn: () => repository.getColumnList({ ...params, size: PAGE_SIZE }),
    initialData,
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });
