import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { ConsultCases } from './consult-cases';

const mocks = vi.hoisted(() => ({ getCaseList: vi.fn() }));
vi.mock('@/entities/consultation-lead', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/entities/consultation-lead')>()),
  repository: mocks,
}));

const renderIt = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ConsultCases />
    </QueryClientProvider>
  );

describe('먼저 올라온 고민과 답 (시안 pub.worry 오른쪽 열)', () => {
  test('CC-01 공개 글을 제목·종류·반응 수와 함께 글 주소로 잇는다', async () => {
    mocks.getCaseList.mockResolvedValue({
      content: [
        {
          caseId: 7,
          question: '개념은 아는데 시험지 첫 줄이 안 써져요',
          summary: '익명 고민',
          category: '공부 방법',
          avatarKey: '',
          publishedAt: '2026-12-05T10:00:00',
          likeCount: 3,
          commentCount: 2,
        },
      ],
      number: 0,
      size: 10,
      totalElements: 1,
    });
    renderIt();
    const link = await screen.findByRole('link', { name: /첫 줄이 안 써져요/ });
    expect(link.getAttribute('href')).toBe('/consult/7');
    expect(link).toHaveTextContent('공부 방법 · 답변 공개 · 도움이 됐어요 3 · 댓글 2');
  });

  test('CC-02 0건이면 지어낸 글로 채우지 않고 이유를 적는다', async () => {
    mocks.getCaseList.mockResolvedValue({ content: [], number: 0, size: 10, totalElements: 0 });
    renderIt();
    expect(await screen.findByText(/지어낸 글로 채우지 않아요/)).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });

  test('CC-03 옛 접수가 분류 칸에 남긴 유입 경로 값은 화면에 보이지 않는다', async () => {
    mocks.getCaseList.mockResolvedValue({
      content: [
        {
          caseId: 8, question: '질문', summary: 's', category: 'home_consult_cta',
          avatarKey: '', publishedAt: '2026-12-05T10:00:00', likeCount: 0, commentCount: 0,
        },
      ],
      number: 0, size: 10, totalElements: 1,
    });
    renderIt();
    const link = await screen.findByRole('link', { name: /질문/ });
    expect(link.textContent).not.toContain('home_consult_cta');
    expect(link).toHaveTextContent('수학 공부 고민');
  });
});
