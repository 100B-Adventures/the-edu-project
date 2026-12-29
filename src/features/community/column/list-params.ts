// 칼럼 목록 주소의 정렬·쪽 읽기. 서버(첫 글 목록)와 화면이 같은 규칙을 쓴다.
import {
  type ColumnPage,
  type ColumnSortOption,
  SERVER_PRELOAD_TIMEOUT_MS,
  repository,
} from '@/entities/column';

export const COLUMN_PAGE_SIZE = 10;

export const parseColumnSort = (value?: string): ColumnSortOption =>
  value === 'POPULAR' ? value : 'LATEST';

export const parseColumnPage = (value?: string) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
};

export type InitialColumnList = {
  page: number;
  sort: ColumnSortOption;
  data: ColumnPage;
};

export type ColumnListSearchParams = Promise<{ sort?: string; page?: string }>;

/** 서버 HTML 에 목록을 내기 위한 첫 조회(GEO-03). 실패하면 화면에서 받는다. */
export const loadInitialColumnList = async (
  searchParams: ColumnListSearchParams
): Promise<InitialColumnList | undefined> => {
  const query = await searchParams;
  const sort = parseColumnSort(query.sort);
  const page = parseColumnPage(query.page);
  try {
    const data = await repository.getColumnList(
      { page: page - 1, size: COLUMN_PAGE_SIZE, sort },
      { timeout: SERVER_PRELOAD_TIMEOUT_MS }
    );
    return { page, sort, data };
  } catch {
    return undefined;
  }
};
