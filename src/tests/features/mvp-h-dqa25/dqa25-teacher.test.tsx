import { AppTabBar } from '@/features/app-shell/components/app-tab-bar';
import { buildShellNav } from '@/features/app-shell/model/nav-config';
import { ProgramMaterialPane } from '@/features/mvp-h-program/components/program-material-pane';
import { backendExtras } from '@/features/mvp-h-slice3/api/backend-extras';
import { BestPreview } from '@/features/mvp-h-slice3/components/best/best-preview';
import { BestSendBar } from '@/features/mvp-h-slice3/components/best/best-send-bar';
import { CheckoutProductCard } from '@/features/mvp-h-slice3/components/checkout-parts';
import { OfficeFrame } from '@/features/study-rooms/components/office/office-frame';
import { LessonRequestPanel } from '@/features/teachers/components/lesson-request-panel';
import { RecentNotes } from '@/features/teaching-lesson/components/student-detail/recent-notes';
import { BottomToastContent } from '@/shared/components/ui/bottom-toast-content';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  post: vi.fn(),
  patch: vi.fn(),
  path: '/study-rooms/1/note',
}));

vi.mock('@/shared/api', () => ({
  api: {
    private: { post: mocks.post, patch: mocks.patch, get: vi.fn() },
    public: { get: vi.fn() },
  },
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => mocks.path,
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/features/tutorial/hooks/use-tutorial', () => ({
  useTutorialView: () => ({ data: undefined }),
}));
vi.mock('@/features/app-shell/hooks/use-shell-queries', () => ({
  useOfficeSummaryQuery: () => ({
    data: undefined,
    error: { response: { status: 403 } },
    isError: true,
    isPending: false,
    refetch: vi.fn(),
  }),
  useNoticesQuery: () => ({ data: undefined, isPending: true }),
  useRoomLecturesQuery: () => ({ data: undefined }),
}));
vi.mock('@/features/dashboard/hooks/use-student-dashboard-query', () => ({
  useStudentDashboardStudyRoomListQuery: () => ({ data: [] }),
}));
vi.mock('@/features/dashboard/hooks/use-teacher-dashboard-query', () => ({
  useTeacherDashboardStudyRoomListQuery: () => ({ data: [] }),
}));
vi.mock(
  '@/features/study-rooms/components/office/upcoming-homework-model',
  () => ({
    useUpcomingHomework: () => ({
      status: 'loading',
      items: [],
      restItems: [],
      refetch: vi.fn(),
    }),
  })
);

const QUIET = { suppressGlobalErrorToast: true };

describe('디자인 QA25 선생님·수업·결제 묶음', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mocks.post.mockReset();
    mocks.patch.mockReset();
  });

  it('DQA25-REQ 승인·신청 실패는 화면 안 한 줄로만 알리고 전역 서버 오류 알림을 끈다', async () => {
    mocks.post.mockRejectedValue({ response: { status: 500 } });
    mocks.patch.mockRejectedValue({ response: { status: 500 } });
    await backendExtras.sendLessonRequest({ teacherId: 1, message: 'm' });
    await backendExtras.answerLessonRequest(1, true, true);
    expect(mocks.post.mock.calls[0]?.[2]).toMatchObject(QUIET);
    expect(mocks.patch.mock.calls[0]?.[2]).toMatchObject(QUIET);
  });

  it.each(['CODE_INVALID', 'CODE_LOCKED'] as const)(
    'DQA25-LT %s 문구는 초대 코드 칸 바로 아래에 한 번만 보인다',
    async (result) => {
      vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([]);
      vi.spyOn(backendExtras, 'lessonIntakeAccepting').mockResolvedValue(true);
      vi.spyOn(backendExtras, 'mentorTeacherId').mockResolvedValue(9);
      vi.spyOn(backendExtras, 'sendLessonRequest').mockResolvedValue(result);
      render(<LessonRequestPanel />);
      fireEvent.click(screen.getByRole('button', { name: '고2' }));
      fireEvent.click(screen.getByTestId('lesson-request-send'));
      const line = await screen.findByTestId('lesson-code-error');
      expect(screen.getByLabelText('초대 코드').nextElementSibling).toBe(line);
      expect(screen.getAllByRole('alert')).toHaveLength(1);
      await waitFor(() =>
        expect(screen.getByLabelText('초대 코드')).toHaveFocus()
      );
    }
  );

  it('DQA25-ROOM 막힌 방은 자물쇠·채운 "내 방 목록" 단추를 보이고 메뉴 선택을 끈다', () => {
    const tabs = buildShellNav({
      role: 'ROLE_STUDENT',
      track: 'PAID',
      roomId: 1,
      sliceOneEnabled: true,
    }).tabs;
    const { container } = render(
      <>
        <OfficeFrame
          studyRoomId={1}
          role="student"
          segment="note"
          selectedGroupId="all"
          onSelectGroup={() => {}}
        >
          <div />
        </OfficeFrame>
        <AppTabBar items={tabs} />
      </>
    );
    expect(screen.getByText('초대받은 방만 들어갈 수 있어요')).toBeVisible();
    expect(screen.getByRole('link', { name: '내 방 목록' })).toBeVisible();
    expect(container.querySelector('section svg')).not.toBeNull();
    expect(container.querySelector('[aria-current="page"]')).toBeNull();
  });

  it('DQA25-TSTU 최근 노트에 시안 밖 "노트 보기" 줄이 없고, 눈금은 한 줄이다', () => {
    render(
      <RecentNotes
        studentId={1}
        attached={[]}
        notes={[
          {
            noteId: 1,
            kind: 'CONCEPT' as const,
            nodeId: 2,
            title: '노트',
            at: '2026-12-22T00:00:00',
            thumbnailUrl: null,
            pinCount: null,
            unconfirmed: false,
          },
        ]}
      />
    );
    expect(screen.queryByTestId('tstu-note-open')).toBeNull();
    const css = readFileSync(
      join(process.cwd(), 'src/styles/mvp-h-tstudent.css'),
      'utf8'
    );
    expect(css).toMatch(/\.tstu-axis \{\s*white-space: nowrap;/);
  });

  it('DQA25-TOAST plain 알림은 닫기 X 가 없다', () => {
    render(
      <BottomToastContent
        message="보냈어요"
        plain
      />
    );
    expect(screen.queryByRole('button', { name: '닫기' })).toBeNull();
  });

  it('DQA25-TBEST 1024 이상에서 알리기 막대는 오른쪽 미리보기 칸을 덮지 않는다', () => {
    render(<BestSendBar count={1} />);
    expect(screen.getByTestId('best-send-bar').className).toContain(
      'shell:mr-[calc(var(--spacing-odok-aside-review-wide)'
    );
  });

  it('DQA25-P58 제목 아래는 쪽 줄이 먼저이고 선생님 자료는 그 아래다', () => {
    render(
      <ProgramMaterialPane
        kicker="k"
        title="t"
        tab="book"
        onTabChange={() => {}}
        photos={{}}
        onPhoto={() => {}}
        pins={[]}
        onAddPin={() => {}}
        onRemovePin={() => {}}
        referenceAnchors={['112쪽']}
        teacherMaterials={{
          items: [],
          loading: false,
          error: false,
          onRetry: () => {},
          onAttach: () => {},
        }}
        videoUnlocked={false}
        assignments={[]}
        dayNo={1}
        chapHiddenOnMobile={false}
        statusLine={null}
      />
    );
    const row = screen.getByTestId('p58-chapter-row');
    const materials = screen.getByTestId('p58-teacher-materials');
    expect(
      row.compareDocumentPosition(materials) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('DQA25-TBEST-PHOTO 미리보기 사진 칸은 4:5 그대로이고 높이를 자르지 않는다(시안 .bdet .ph)', () => {
    render(
      <BestPreview
        candidate={
          {
            title: '수와 식',
            studentName: '학생',
            preview: '1쪽',
            selected: false,
          } as never
        }
        reason=""
        onReasonChange={() => {}}
        onToggle={() => {}}
        onBack={() => {}}
      />
    );
    const frame = screen.getByTestId('best-preview-photo').className;
    expect(frame.split(' ')).toEqual(
      expect.arrayContaining(['aspect-[4/5]', 'shrink-0'])
    );
    expect(frame).not.toMatch(/(^|[ :])(max-h|h)-/);
  });

  it('DQA25-CHK 상품 줄에 가격을 덧붙이지 않는다', () => {
    render(
      <CheckoutProductCard
        title={null}
        product={
          { productId: 8, planType: 'SELF_PACED', price: 99000 } as never
        }
      />
    );
    expect(screen.getByTestId('checkout-product')).not.toHaveTextContent(
      '99,000원'
    );
  });
});
