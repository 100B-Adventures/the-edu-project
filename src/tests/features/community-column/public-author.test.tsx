// GEO-05: 공개 칼럼 화면의 서버 HTML 과 직렬화 데이터에 강사 실명이 없어야 한다.
import { type ReactElement } from 'react';
import { renderToString } from 'react-dom/server';

import ColumnDetailPage, {
  generateMetadata,
} from '@/app/(home)/community/column/[id]/page';
import ColumnListPage from '@/app/(home)/community/column/page';
import BoardPage from '@/app/(public)/board/page';
import { SERVER_PRELOAD_TIMEOUT_MS, repository } from '@/entities/column';
import { communityCommentRepository } from '@/features/community-comment/api/community-comment.repository';
import { api } from '@/shared/api';
import { TEACHER } from '@/shared/constants';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/community/column',
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
  notFound: vi.fn(),
}));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ host: 'hongong.today' }),
}));

const item = {
  id: 1,
  title: '오답 세 줄',
  authorName: TEACHER.memberName,
  authorNickname: TEACHER.memberName,
  tags: [],
  thumbnailUrl: null,
  viewCount: 1,
  likeCount: 1,
  regDate: '2026-08-03T20:00:00',
};
const body = JSON.stringify({
  type: 'doc',
  content: [
    { type: 'paragraph', content: [{ type: 'text', text: '본문 문장' }] },
  ],
});
const detail = {
  ...item,
  content: body,
  resolvedContent: { content: body, expiresAt: null },
  liked: null,
  modDate: item.regDate,
};
const page = {
  pageNumber: 0,
  size: 10,
  totalElements: 1,
  totalPages: 1,
  content: [item],
};

const get = vi.spyOn(api.public, 'get');

beforeEach(() => {
  get.mockReset();
  get.mockImplementation(async (url: string) => ({
    status: 200,
    message: '',
    data: url.endsWith('/1') ? detail : page,
  }));
});

const render = (element: ReactElement) =>
  renderToString(
    <QueryClientProvider client={new QueryClient()}>
      {element}
    </QueryClientProvider>
  );

const expectPublicOnly = (element: ReactElement) => {
  const html = render(element);
  expect(html).toContain(TEACHER.name);
  expect(html).not.toContain(TEACHER.memberName);
  // 서버 컴포넌트가 클라이언트로 넘기는 값(직렬화 데이터)
  expect(JSON.stringify(element)).not.toContain(TEACHER.memberName);
};

describe('서버 HTML 에 실명 없음', () => {
  const searchParams = Promise.resolve({});

  it('/board', async () => {
    expectPublicOnly(await BoardPage({ searchParams }));
  });

  it('칼럼 목록', async () => {
    expectPublicOnly(await ColumnListPage({ searchParams }));
  });

  it('칼럼 상세와 메타 태그', async () => {
    const props = { params: Promise.resolve({ id: '1' }), searchParams };
    expectPublicOnly(await ColumnDetailPage(props));
    expect(JSON.stringify(await generateMetadata(props))).not.toContain(
      TEACHER.memberName
    );
  });

  it('서버 선조회에는 제한 시간을 준다', async () => {
    await ColumnListPage({ searchParams });
    expect(SERVER_PRELOAD_TIMEOUT_MS).toBe(3000);
    expect(get).toHaveBeenCalledWith(
      '/public/column-articles',
      expect.objectContaining({ timeout: SERVER_PRELOAD_TIMEOUT_MS })
    );
  });

  it('제한 시간을 넘기면 첫 자료 없이 열고 화면에서 받는다', async () => {
    get.mockRejectedValue(new Error('timeout of 3000ms exceeded'));
    const element = await ColumnListPage({ searchParams });
    expect(element.props.children.props).toEqual({ initial: undefined });
  });

  it('이름이 일부만 겹치는 다른 작성자는 바꾸지 않는다', async () => {
    const other = `${TEACHER.memberName}우`;
    get.mockResolvedValue({
      status: 200,
      message: '',
      data: { ...page, content: [{ ...item, authorName: other }] },
    } as never);
    const result = await repository.getColumnList({
      page: 0,
      size: 10,
      sort: 'LATEST',
    });
    expect(result.content[0]?.authorName).toBe(other);
  });

  it('공개 댓글의 작성자 이름도 공개 표기로 바꾼다', async () => {
    get.mockResolvedValue({
      status: 200,
      message: '',
      data: {
        publicNoteId: 1,
        commentsEnabled: true,
        canManageComments: false,
        canWrite: false,
        comments: [
          {
            id: 1,
            publicNoteId: 1,
            parentCommentId: null,
            authorNickname: TEACHER.memberName,
            authorRole: 'TEACHER',
            content: '댓글',
            createdAt: item.regDate,
            updatedAt: null,
            deleted: false,
            canEdit: false,
            canDelete: false,
            canHide: false,
            hiddenByOwner: null,
            mine: false,
            safetyTarget: null,
          },
        ],
      },
    } as never);
    const thread = await communityCommentRepository.list(1);
    expect(thread.comments[0]?.authorNickname).toBe(TEACHER.name);
  });
});
