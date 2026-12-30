import { renderWithProviders } from '@/tests/utils';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import {
  BestNotesPage,
  DeclarationPage,
  PublicFeedPage,
  PublicNotePage,
  PublishNotePage,
} from './community-pages';

const mocks = vi.hoisted(() => ({
  feed: vi.fn(),
  feedItem: vi.fn(),
  cheer: vi.fn(),
  reportContent: vi.fn(),
  createDeclaration: vi.fn(),
  publishDeclaration: vi.fn(),
  bestCandidates: vi.fn(),
  confirmProgramEnrollment: vi.fn(),
  pickBest: vi.fn(),
  deleteBest: vi.fn(),
  getColumnList: vi.fn(),
  publicNoteSourceImage: vi.fn(),
  publishNote: vi.fn(),
  routerBack: vi.fn(),
  routerPush: vi.fn(),
  commentPublicNoteIds: [] as number[],
  searchQuery: '',
  sessionStatus: 'authenticated' as 'authenticated' | 'unauthenticated',
}));

vi.mock('@/providers/session/session-context', async (importOriginal) => ({
  ...(await importOriginal<
    typeof import('@/providers/session/session-context')
  >()),
  useSession: () => ({
    status: mocks.sessionStatus,
    member: null,
    error: null,
    refresh: vi.fn(),
  }),
}));

vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  useRouter: () => ({
    back: mocks.routerBack,
    forward: vi.fn(),
    prefetch: vi.fn(),
    push: mocks.routerPush,
    refresh: vi.fn(),
    replace: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams(mocks.searchQuery),
}));

vi.mock('../api/slice3.repository', () => ({
  slice3Repository: mocks,
}));

vi.mock('@/entities/column', () => ({
  repository: {
    getColumnList: mocks.getColumnList,
  },
}));

vi.mock('@/features/community-comment', () => ({
  CommunityCommentContainer: ({ publicNoteId }: { publicNoteId: number }) => {
    mocks.commentPublicNoteIds.push(publicNoteId);
    return <section aria-label="공개 노트 댓글" />;
  },
}));

vi.mock(
  '@/features/public-note-redaction/components/public-note-redaction-editor',
  () => ({
    PublicNoteRedactionEditor: ({
      sourceImage,
      onConfirm,
    }: {
      sourceImage: { sourceImageId: string; privateSourceImageUrl: string };
      onConfirm: (confirmation: {
        sourceImageId: string;
        sourceWidth: number;
        sourceHeight: number;
        rectangles: Array<{
          id: string;
          x: number;
          y: number;
          width: number;
          height: number;
        }>;
        consent: true;
      }) => void;
    }) => (
      <div>
        <span>{sourceImage.privateSourceImageUrl}</span>
        <button
          type="button"
          onClick={() =>
            onConfirm({
              sourceImageId: sourceImage.sourceImageId,
              sourceWidth: 1440,
              sourceHeight: 1920,
              rectangles: [
                { id: 'local-only', x: 120, y: 320, width: 440, height: 160 },
              ],
              consent: true,
            })
          }
        >
          가림 결과 확인
        </button>
      </div>
    ),
  })
);

describe('MVP-H S2 커뮤니티 UI 계약', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.commentPublicNoteIds.length = 0;
    mocks.searchQuery = '';
    mocks.sessionStatus = 'authenticated';
    mocks.feed.mockResolvedValue([]);
    mocks.getColumnList.mockResolvedValue({
      pageNumber: 0,
      size: 10,
      totalElements: 1,
      totalPages: 1,
      content: [
        {
          id: 77,
          title: '오답을 다시 푸는 순서',
          authorName: '조성진',
          authorNickname: null,
          tags: ['오답'],
          thumbnailUrl: null,
          viewCount: 12,
          likeCount: 3,
          regDate: '2026-11-28T00:00:00Z',
        },
      ],
    });
    mocks.feedItem.mockResolvedValue({
      id: 1,
      kind: 'NOTE',
      noteKind: null,
      source: null,
      title: '함수 오답 정리',
      preview: '가림 처리한 풀이예요.',
      cheers: 2,
      best: false,
      redactedImageUrl: null,
    });
    mocks.publicNoteSourceImage.mockResolvedValue({
      sourceType: 'UNIT_NOTE_PAGE',
      sourceId: 456,
      sourceVersionNo: 3,
      handwritingAssetId: 701,
      sourceImageId: 'media-source-701',
      sourceWidth: 1440,
      sourceHeight: 1920,
      privateSourceImageUrl: 'https://private.example/source-701',
    });
    mocks.bestCandidates.mockResolvedValue([]);
    mocks.createDeclaration.mockResolvedValue({
      id: 9,
      kind: 'RESOLVE',
      body: '매일 한 문제를 다시 풀겠다.',
      redactedPreview: '매일 한 문제를 다시 풀겠다.',
      visibility: 'PRIVATE',
      evalStatus: 'NONE',
      evaluation: null,
    });
    mocks.publishDeclaration.mockResolvedValue({
      id: 9,
      kind: 'RESOLVE',
      body: '매일 한 문제를 다시 풀겠다.',
      redactedPreview: '매일 한 문제를 다시 풀겠다.',
      visibility: 'PUBLIC_ANON',
      evalStatus: 'NONE',
      evaluation: null,
    });
  });

  test('T-S2-UI-01 상위 탭 4칸(노트·영상·글·자기선언)과 노트 칩(전체·개념·풀이)을 탐색한다', async () => {
    renderWithProviders(<PublicFeedPage />);

    expect(await screen.findByText('아직 올라온 노트가 없어요')).toBeVisible();
    expect(
      screen.getAllByRole('link', { name: '내 노트 올리기' })
    ).toHaveLength(1);
    expect(
      screen.getByRole('link', { name: '내 노트 올리기' })
    ).toHaveAttribute('href', '/dashboard/student/unit-notes');
    expect(screen.getByRole('link', { name: '올리기' })).toBeVisible();
    expect(screen.getByRole('tab', { name: '노트' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(screen.getByRole('tab', { name: '자기선언' })).toHaveAttribute(
      'href',
      '/declarations/new'
    );
    expect(screen.getByRole('tab', { name: '전체' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(mocks.feed).toHaveBeenLastCalledWith('NOTE', 'ALL');

    fireEvent.click(screen.getByRole('tab', { name: '개념노트' }));
    expect(
      await screen.findByText('아직 공개된 개념노트가 없어요')
    ).toBeVisible();

    fireEvent.click(screen.getByRole('tab', { name: '풀이노트' }));
    expect(
      await screen.findByText('아직 공개된 풀이노트가 없어요')
    ).toBeVisible();
    // 노트 칩 셋은 한 번 받아 칩에서 거른다(서버 필터 재호출 없음).
    expect(mocks.feed.mock.calls.every((call) => call[1] === 'ALL')).toBe(true);

    fireEvent.click(screen.getByRole('tab', { name: '영상' }));
    // A047: 영상 탭은 안내문이 아니라 선생님 영상 카드 목록이다(시안 3.1.9 pub.feed 영상 탭).
    expect(await screen.findByTestId('feed-video-list')).toBeVisible();
    expect(screen.getByText('개념노트는 왜 직접 써야 할까')).toBeVisible();
    expect(
      screen.queryByText('영상 원천을 연결하는 중이에요')
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: '글' }));
    expect(await screen.findByText('오답을 다시 푸는 순서')).toBeVisible();
    expect(screen.getByRole('link', { name: '글 읽기' })).toHaveAttribute(
      'href',
      '/community/column/77'
    );
    expect(mocks.getColumnList).toHaveBeenCalledWith({
      page: 0,
      size: 10,
      sort: 'LATEST',
    });
  });

  test('T-S2-UI-05 노트 제목이 아니라 서버 source로 종류를 표시한다', async () => {
    mocks.feed.mockResolvedValue([
      {
        id: 31,
        kind: 'NOTE',
        noteKind: 'SOLUTION',
        source: { type: 'SOLUTION_NOTE', id: 88 },
        title: '함수 개념을 한 장에 정리했어요',
        preview: '제목에 개념이 있어도 서버 source가 풀이면 풀이노트예요.',
        cheers: 4,
        best: false,
      },
    ]);

    renderWithProviders(<PublicFeedPage />);

    const card = within(await screen.findByTestId('feed-photo-card'));
    expect(card.getByText('풀이노트')).toBeVisible();
    expect(card.queryByText('개념노트')).not.toBeInTheDocument();
  });

  test('T-S2-MODERATION-02 PENDING 접수는 공개 상세로 이동하지 않고 승인 대기를 안내한다', async () => {
    mocks.searchQuery = 'sourceType=UNIT_NOTE_PAGE&sourceId=456';
    mocks.publishNote.mockResolvedValue({ id: 91, status: 'PENDING' });

    renderWithProviders(<PublishNotePage />);
    fireEvent.click(
      await screen.findByRole('button', { name: '가림 결과 확인' })
    );

    expect(
      await screen.findByText('공개 승인 접수를 기다리고 있어요')
    ).toBeVisible();
    expect(screen.getByText(/접수 번호 91/)).toBeVisible();
    expect(
      screen.getByRole('link', { name: '커뮤니티로 돌아가기' })
    ).toHaveAttribute('href', '/community');
    expect(mocks.routerPush).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('button', { name: '가림 결과 확인' })
    ).not.toBeInTheDocument();
  });

  test('T-S2-MODERATION-03 명시 PUBLISHED와 실제 id 응답일 때만 공개 상세로 이동한다', async () => {
    mocks.searchQuery = 'sourceType=UNIT_NOTE_PAGE&sourceId=456';
    mocks.publishNote.mockResolvedValue({ id: 91, status: 'PUBLISHED' });

    renderWithProviders(<PublishNotePage />);

    expect(
      await screen.findByText('https://private.example/source-701')
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '가림 결과 확인' }));

    await waitFor(() =>
      expect(mocks.publishNote).toHaveBeenCalledWith(
        {
          sourceType: 'UNIT_NOTE_PAGE',
          sourceId: 456,
          sourceVersionNo: 3,
          sourceImageId: 'media-source-701',
          sourceWidth: 1440,
          sourceHeight: 1920,
          rectangles: [{ x: 120, y: 320, width: 440, height: 160 }],
          publicConsent: true,
        },
        expect.any(String)
      )
    );
    expect(mocks.routerPush).toHaveBeenCalledWith('/community/notes/91');
  });

  test('T-S2-MODERATION-04 status 누락은 PUBLISHED로 추정하지 않고 입력과 멱등키를 보존한다', async () => {
    mocks.searchQuery = 'sourceType=UNIT_NOTE_PAGE&sourceId=456';
    mocks.publishNote
      .mockResolvedValueOnce({ id: 91 })
      .mockResolvedValueOnce({ id: 91, status: 'PUBLISHED' });

    renderWithProviders(<PublishNotePage />);

    const confirm = await screen.findByRole('button', {
      name: '가림 결과 확인',
    });
    fireEvent.click(confirm);
    expect(
      await screen.findByText(/가림 영역은 그대로 두고 다시 시도/)
    ).toBeVisible();
    expect(mocks.routerPush).not.toHaveBeenCalled();
    expect(confirm).toBeVisible();

    fireEvent.click(confirm);
    await waitFor(() =>
      expect(mocks.routerPush).toHaveBeenCalledWith('/community/notes/91')
    );
    expect(mocks.publishNote.mock.calls[0]?.[1]).toBe(
      mocks.publishNote.mock.calls[1]?.[1]
    );
  });

  test('T-S2-UI-07 원본 참조가 없으면 가짜 ID 대신 선택 안내를 보인다', () => {
    renderWithProviders(<PublishNotePage />);

    expect(screen.getByText('공개할 노트를 먼저 골라 주세요')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: '가림 결과 확인' })
    ).not.toBeInTheDocument();
    expect(mocks.publishNote).not.toHaveBeenCalled();
  });

  test('T-S2-UI-08 같은 가림 payload 실패 재시도는 같은 멱등키와 영역을 유지한다', async () => {
    mocks.searchQuery = 'sourceType=UNIT_NOTE_PAGE&sourceId=456';
    mocks.publishNote
      .mockRejectedValueOnce(new Error('temporary'))
      .mockResolvedValueOnce({ id: 91 });

    renderWithProviders(<PublishNotePage />);

    const confirm = await screen.findByRole('button', {
      name: '가림 결과 확인',
    });
    fireEvent.click(confirm);
    expect(
      await screen.findByText(/가림 영역은 그대로 두고 다시 시도/)
    ).toBeVisible();
    fireEvent.click(confirm);

    await waitFor(() => expect(mocks.publishNote).toHaveBeenCalledTimes(2));
    expect(mocks.publishNote.mock.calls[0]?.[1]).toBe(
      mocks.publishNote.mock.calls[1]?.[1]
    );
    expect(mocks.publishNote.mock.calls[0]?.[0]).toEqual(
      mocks.publishNote.mock.calls[1]?.[0]
    );
  });

  test('T-S2-UI-09 원본 변경 409는 자동 재게시하지 않고 최신 원본 확인을 요구한다', async () => {
    mocks.searchQuery = 'sourceType=UNIT_NOTE_PAGE&sourceId=456';
    mocks.publishNote.mockRejectedValue({
      isAxiosError: true,
      response: { status: 409, data: { code: 'PUBLIC_NOTE_SOURCE_CHANGED' } },
    });

    renderWithProviders(<PublishNotePage />);
    fireEvent.click(
      await screen.findByRole('button', { name: '가림 결과 확인' })
    );

    const refresh = await screen.findByRole('button', {
      name: '최신 원본 다시 확인',
    });
    expect(mocks.publishNote).toHaveBeenCalledTimes(1);
    fireEvent.click(refresh);
    await waitFor(() =>
      expect(mocks.publicNoteSourceImage).toHaveBeenCalledTimes(2)
    );
    expect(mocks.publishNote).toHaveBeenCalledTimes(1);
  });

  test('T-S2-UI-10 공개 상세는 가림 사본 URL만 이미지로 렌더하고 legacy는 본문만 유지한다', async () => {
    mocks.feedItem.mockResolvedValue({
      id: 91,
      kind: 'NOTE',
      noteKind: 'CONCEPT',
      source: { type: 'UNIT_NOTE_PAGE', id: 456 },
      title: '등차수열',
      preview: '가림된 본문 미리보기',
      cheers: 0,
      best: false,
      redactedImageUrl: 'https://public.example/redacted-91',
    });

    const view = renderWithProviders(<PublicNotePage id={91} />);
    expect(
      await screen.findByRole('img', { name: '등차수열 가림 사본' })
    ).toHaveAttribute('src', 'https://public.example/redacted-91');
    expect(
      screen.getByRole('region', { name: '공개 노트 댓글' })
    ).toBeVisible();
    expect(mocks.commentPublicNoteIds).toEqual([91]);
    view.unmount();

    mocks.feedItem.mockResolvedValue({
      id: 92,
      kind: 'NOTE',
      noteKind: null,
      source: null,
      title: '예전 공개 노트',
      preview: '본문 미리보기만 있어요.',
      cheers: 0,
      best: false,
      redactedImageUrl: null,
    });
    renderWithProviders(<PublicNotePage id={92} />);
    expect(await screen.findByText('본문 미리보기만 있어요.')).toBeVisible();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  describe('PUB-W1-5 링크 복사는 어느 환경에서도 반응한다', () => {
    const item = {
      id: 8,
      kind: 'NOTE',
      noteKind: 'CONCEPT',
      source: null,
      title: '순간변화율',
      preview: '본문',
      cheers: 1,
      best: false,
      redactedImageUrl: null,
    };
    const setClipboard = (value: unknown) =>
      Object.defineProperty(navigator, 'clipboard', {
        value,
        configurable: true,
      });
    const setExec = (value: unknown) =>
      Object.defineProperty(document, 'execCommand', {
        value,
        configurable: true,
      });

    test('T-PUB-W1-5a 클립보드 API 가 있으면 그것으로 복사하고 "복사했어요" 가 뜬다', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      setClipboard({ writeText });
      mocks.feedItem.mockResolvedValue(item);
      renderWithProviders(<PublicNotePage id={8} />);
      fireEvent.click(await screen.findByRole('button', { name: '링크 복사' }));
      expect(await screen.findByText('복사했어요')).toBeVisible();
      expect(writeText).toHaveBeenCalledWith(window.location.href);
    });

    test('T-PUB-W1-5b 클립보드 API 가 없거나 거절되면 임시 입력칸으로 복사하고 "복사했어요" 가 뜬다', async () => {
      setClipboard({
        writeText: vi.fn().mockRejectedValue(new Error('denied')),
      });
      const exec = vi.fn().mockReturnValue(true);
      setExec(exec);
      mocks.feedItem.mockResolvedValue(item);
      renderWithProviders(<PublicNotePage id={8} />);
      fireEvent.click(await screen.findByRole('button', { name: '링크 복사' }));
      expect(await screen.findByText('복사했어요')).toBeVisible();
      expect(exec).toHaveBeenCalledWith('copy');
      expect(document.querySelector('textarea[readonly]')).toBeNull();
    });

    test('T-PUB-W1-5c 임시 입력칸 복사도 실패하면 "복사하지 못했어요" 를 보여 준다(반응 없음 금지)', async () => {
      setClipboard(undefined);
      setExec(vi.fn().mockReturnValue(false));
      mocks.feedItem.mockResolvedValue(item);
      renderWithProviders(<PublicNotePage id={8} />);
      fireEvent.click(await screen.findByRole('button', { name: '링크 복사' }));
      expect(await screen.findByText('복사하지 못했어요')).toBeVisible();
    });
  });

  test('T-A057 비회원이 응원·신고를 누르면 서버를 부르지 않고 숫자도 안 올리며 로그인 시트가 뜬다', async () => {
    mocks.sessionStatus = 'unauthenticated';
    mocks.feedItem.mockResolvedValue({
      id: 8,
      kind: 'NOTE',
      noteKind: 'CONCEPT',
      source: null,
      title: '순간변화율',
      preview: '본문',
      cheers: 1,
      best: false,
      redactedImageUrl: null,
    });
    renderWithProviders(<PublicNotePage id={8} />);
    const cheer = await screen.findByRole('button', { name: '응원 보내기' });
    expect(cheer).toHaveTextContent('1');
    fireEvent.click(cheer);
    expect(
      await screen.findByText('로그인하면 응원할 수 있어요')
    ).toBeVisible();
    expect(mocks.cheer).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: '응원 보내기', hidden: true })
    ).toHaveTextContent('1');
    expect(
      screen.getByRole('link', { name: '카카오로 3초 로그인' })
    ).toHaveAttribute('href', '/login?redirect=%2Fcommunity%2Fnotes%2F8');
  });

  test('T-S2-REPORT-02 비회원이 깃발을 누르면 로그인 안내만 뜨고 신고는 안 나간다', async () => {
    mocks.sessionStatus = 'unauthenticated';
    mocks.feedItem.mockResolvedValue({
      id: 8,
      kind: 'NOTE',
      noteKind: 'CONCEPT',
      source: null,
      title: '순간변화율',
      preview: '본문',
      cheers: 1,
      best: false,
      redactedImageUrl: null,
    });
    renderWithProviders(<PublicNotePage id={8} />);
    fireEvent.click(await screen.findByRole('button', { name: '신고하기' }));
    expect(
      await screen.findByRole('link', { name: '카카오로 3초 로그인' })
    ).toBeVisible();
    expect(
      screen.queryByRole('group', { name: '신고 사유', hidden: true })
    ).not.toBeInTheDocument();
    expect(mocks.reportContent).not.toHaveBeenCalled();
  });

  test('T-S2-REPORT-01 깃발만 누르거나 취소하면 신고가 안 나가고, 사유를 고르면 한 번만 나간다', async () => {
    mocks.feedItem.mockResolvedValue({
      id: 8,
      kind: 'NOTE',
      noteKind: 'CONCEPT',
      source: null,
      title: '순간변화율',
      preview: '본문',
      cheers: 1,
      best: false,
      redactedImageUrl: null,
    });
    mocks.reportContent.mockResolvedValue({ created: true });
    renderWithProviders(<PublicNotePage id={8} />);
    const flag = await screen.findByRole('button', { name: '신고하기' });
    fireEvent.click(flag);
    expect(mocks.reportContent).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '취소' }));
    expect(
      screen.queryByRole('group', { name: '신고 사유' })
    ).not.toBeInTheDocument();
    expect(mocks.reportContent).not.toHaveBeenCalled();

    fireEvent.click(flag);
    fireEvent.click(screen.getByRole('button', { name: '광고·도배예요' }));
    expect(await screen.findByText('신고를 접수했어요')).toBeVisible();
    expect(mocks.reportContent).toHaveBeenCalledTimes(1);
    expect(mocks.reportContent).toHaveBeenCalledWith('NOTE', 8, 'SPAM');
    expect(flag).toBeDisabled();
  });

  test('T-S2-UI-02 공개 노트 오류는 독립 상태와 커뮤니티 복귀를 보인다', async () => {
    mocks.feedItem.mockRejectedValue(new Error('not found'));
    renderWithProviders(<PublicNotePage id={404} />);

    expect(await screen.findByText('볼 수 없는 노트예요')).toBeVisible();
    expect(screen.getByRole('link', { name: '커뮤니티로' })).toHaveAttribute(
      'href',
      '/community'
    );
  });

  test('T-S2-UI-03b 예전에 AI 평가에 동의한 선언의 평가는 다시 들어와도 보인다', async () => {
    sessionStorage.setItem('declare-last-saved-id', '9');
    Object.assign(mocks, {
      getDeclaration: vi.fn().mockResolvedValue({
        id: 9,
        kind: 'RESOLVE',
        body: '매일 한 문제를 다시 풀겠다.',
        redactedPreview: '매일 한 문제를 다시 풀겠다.',
        visibility: 'PRIVATE',
        evalStatus: 'COMPLETED',
        evaluation: '목표가 분명해요',
      }),
    });
    renderWithProviders(<DeclarationPage />);

    expect(await screen.findByText('다짐 평가가 도착했어요')).toBeVisible();
    sessionStorage.clear();
  });

  test('T-S2-UI-03 선언 저장에는 AI 평가가 없고(PRD AC-87a) 공개 설정만 보인다', async () => {
    mocks.createDeclaration.mockResolvedValue({
      id: 9,
      kind: 'RESOLVE',
      body: '매일 한 문제를 다시 풀겠다.',
      redactedPreview: '매일 한 문제를 다시 풀겠다.',
      visibility: 'PRIVATE',
      evalStatus: 'WAITING',
      evaluation: null,
    });
    renderWithProviders(<DeclarationPage />);

    fireEvent.change(screen.getByLabelText('자기선언 한 줄과 본문'), {
      target: { value: '매일 한 문제를 다시 풀겠다.' },
    });
    expect(screen.queryByRole('checkbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '나만 보기로 저장' }));

    expect(await screen.findByText('커뮤니티 공개 설정')).toBeVisible();
    expect(screen.queryByText(/평가/)).toBeNull();
    expect(mocks.createDeclaration.mock.calls.at(-1)?.[2]).toBe(false);
    expect(screen.getByText('비공개 저장')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: '익명으로 공개하기' }));
    await waitFor(() =>
      expect(mocks.publishDeclaration).toHaveBeenCalledWith(9)
    );
    // AC-87e: 공개를 눌러도 운영 승인 전에는 '익명 공개 중'이 아니라 승인 대기다.
    expect(
      await screen.findByText('확인되면 커뮤니티에 공개돼요')
    ).toBeVisible();
    expect(screen.queryByText('익명 공개 중')).not.toBeInTheDocument();
  });

  test('T-S2-UI-04 교무실 베스트의 역할, 빈 상태, 오류 복구 탐색을 보인다', async () => {
    const view = renderWithProviders(<BestNotesPage />);

    expect(await screen.findByText('이번 주 후보가 아직 없어요')).toBeVisible();
    expect(screen.queryByText('선생님 전용')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '학생 현황으로' })).toHaveAttribute(
      'href',
      '/dashboard/teacher'
    );

    view.unmount();
    mocks.bestCandidates.mockRejectedValue(new Error('forbidden'));
    renderWithProviders(<BestNotesPage />);

    expect(await screen.findByText('후보를 불러오지 못했어요')).toBeVisible();
    expect(screen.getByRole('button', { name: '다시 불러오기' })).toBeEnabled();
    expect(screen.getByText(/선생님 권한과 교무실 연결/)).toBeVisible();
  });
});
