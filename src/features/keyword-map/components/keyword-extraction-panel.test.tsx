import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { KeywordExtractionPanel } from './keyword-extraction-panel';

type ExtractionStub = {
  runId: number;
  pageId: number;
  versionId: number | null;
  status: string;
  errorCode: string | null;
  keywordCount: number;
  correctionRevision: number;
  keywords: Array<{
    canonicalKey: string;
    name: string;
    state: 'PENDING_USER_CONFIRMATION' | 'ACTIVE' | 'SUPPRESSED';
  }>;
};

const mocks = vi.hoisted(() => ({
  query: {
    data: undefined as ExtractionStub | undefined,
    isPending: false,
    isError: false,
    error: undefined as unknown,
    isFetching: false,
    refetch: vi.fn(),
  },
  latestQuery: {
    data: undefined as ExtractionStub | undefined,
    isPending: false,
    isError: false,
    error: undefined as unknown,
    isFetching: false,
    refetch: vi.fn(),
  },
  retry: {
    data: undefined as ExtractionStub | undefined,
    isPending: false,
    isError: false,
    error: undefined as unknown,
    mutate: vi.fn(),
  },
  correct: {
    isPending: false,
    isError: false,
    error: undefined as unknown,
    mutate: vi.fn(),
  },
}));

vi.mock('../hooks/use-keyword-map', () => ({
  useKeywordExtractionQuery: () => mocks.query,
  useLatestKeywordExtractionQuery: () => mocks.latestQuery,
  useKeywordExtractionMutations: () => ({
    retry: mocks.retry,
    correct: mocks.correct,
  }),
}));

const consent = vi.hoisted(() => ({
  data: { granted: true } as { granted: boolean } | undefined,
  isError: false,
  refetch: vi.fn(),
}));
vi.mock('@/features/concept-note-comment', () => ({
  useAiConsent: () => consent,
  AiConsentPrompt: () => <p>AI 코멘트를 쓰려면 설정에서 켜 주세요</p>,
}));

describe('FR50 추출 상태와 사용자 교정 UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    consent.data = { granted: true };
    consent.isError = false;
    mocks.query.data = undefined;
    mocks.query.isPending = false;
    mocks.query.isError = false;
    mocks.query.error = undefined;
    mocks.query.isFetching = false;
    mocks.latestQuery.data = undefined;
    mocks.latestQuery.isPending = false;
    mocks.latestQuery.isError = false;
    mocks.latestQuery.error = undefined;
    mocks.latestQuery.isFetching = false;
    mocks.retry.data = undefined;
    mocks.retry.isPending = false;
    mocks.retry.isError = false;
    mocks.retry.error = undefined;
    mocks.correct.isPending = false;
    mocks.correct.isError = false;
    mocks.correct.error = undefined;
  });

  it('FR50-UI-HTTP-1 입력 이미지 미물질화 실패를 성공처럼 표시하지 않고 명시 재시도한다', async () => {
    mocks.query.data = {
      runId: 7001,
      pageId: 91,
      versionId: 401,
      status: 'FAILED',
      errorCode: 'INPUT_NOT_MATERIALIZED',
      keywordCount: 0,
      correctionRevision: 0,
      keywords: [],
    };
    const user = userEvent.setup();
    render(
      <KeywordExtractionPanel
        pageId={91}
        versionId={401}
        initialRunId={7001}
      />
    );

    expect(
      screen.getByText(
        '이 노트의 실제 이미지가 아직 준비되지 않아 추출하지 못했어요.'
      )
    ).toBeVisible();
    expect(screen.queryByText('실행 7001')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '개념 다시 찾기' }));

    expect(mocks.retry.mutate).toHaveBeenCalledWith(
      { pageId: 91, versionId: 401, reason: 'USER_RETRY' },
      expect.objectContaining({ onSuccess: expect.any(Function) })
    );
  });

  it('FR50-UI-HTTP-2 성공 후보는 확인 대기로 표시하고 revision 기반 교정 payload를 보낸다', async () => {
    mocks.query.data = {
      runId: 7001,
      pageId: 91,
      versionId: 401,
      status: 'SUCCEEDED',
      errorCode: null,
      keywordCount: 1,
      correctionRevision: 3,
      keywords: [
        {
          canonicalKey: 'dict:calculus:derivative',
          name: '미분',
          state: 'PENDING_USER_CONFIRMATION',
        },
      ],
    };
    const user = userEvent.setup();
    render(
      <KeywordExtractionPanel
        pageId={91}
        versionId={401}
        initialRunId={7001}
      />
    );

    expect(screen.getByText('AI 제안 확인 대기')).toBeVisible();
    await user.click(screen.getByRole('button', { name: '확인한 개념 저장' }));

    expect(mocks.correct.mutate).toHaveBeenCalledWith({
      pageId: 91,
      versionId: 401,
      basisRunId: 7001,
      expectedRevision: 3,
      keywords: [{ canonicalKey: 'dict:calculus:derivative', name: '미분' }],
    });
  });

  it('FR50-UI-HTTP-3 409는 최신 상태 재확인을 요구하고 기존 저장을 성공 처리하지 않는다', () => {
    mocks.query.data = {
      runId: 7001,
      pageId: 91,
      versionId: 401,
      status: 'SUCCEEDED',
      errorCode: null,
      keywordCount: 1,
      correctionRevision: 3,
      keywords: [],
    };
    mocks.correct.isError = true;
    mocks.correct.error = {
      isAxiosError: true,
      response: { status: 409 },
    };

    render(
      <KeywordExtractionPanel
        pageId={91}
        initialRunId={7001}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      '다른 변경이 먼저 저장됐어요. 최신 상태를 다시 불러와 확인해 주세요.'
    );
  });

  it('FR50-UI-HTTP-4 runId가 없으면 같은 page/version의 latest 후보를 표시한다', () => {
    mocks.latestQuery.data = {
      runId: 7002,
      pageId: 91,
      versionId: null,
      status: 'SUCCEEDED',
      errorCode: null,
      keywordCount: 1,
      correctionRevision: 1,
      keywords: [
        {
          canonicalKey: 'dict:algebra:function',
          name: '함수',
          state: 'PENDING_USER_CONFIRMATION',
        },
      ],
    };

    render(<KeywordExtractionPanel pageId={91} />);

    expect(screen.getByText('AI 제안 확인 대기')).toBeVisible();
    expect(screen.getByDisplayValue('함수')).toBeVisible();
  });

  it('FR50-UI-HTTP-5 latest 조회 중에는 중복 추출 버튼을 열지 않는다', () => {
    mocks.latestQuery.isPending = true;

    render(
      <KeywordExtractionPanel
        pageId={91}
        versionId={401}
      />
    );

    expect(screen.getByText('개념 후보를 불러오고 있어요.')).toBeVisible();
    expect(
      screen.queryByRole('button', { name: /개념 찾기/ })
    ).not.toBeInTheDocument();
  });

  it('FR50-UI-HTTP-6 계약된 최신 추출 없음만 명시 요청 버튼으로 전환한다', async () => {
    mocks.latestQuery.isError = true;
    mocks.latestQuery.error = {
      isAxiosError: true,
      response: {
        status: 404,
        data: { code: 'KEYWORD_MAP_EXTRACTION_NOT_FOUND' },
      },
    };
    const user = userEvent.setup();

    render(
      <KeywordExtractionPanel
        pageId={91}
        versionId={401}
      />
    );

    expect(
      screen.getByText('이 노트에서 확인할 개념 후보가 아직 없어요.')
    ).toBeVisible();
    await user.click(
      screen.getByRole('button', { name: '이 노트에서 개념 찾기' })
    );
    expect(mocks.retry.mutate).toHaveBeenCalledWith(
      { pageId: 91, versionId: 401, reason: 'USER_RETRY' },
      expect.objectContaining({ onSuccess: expect.any(Function) })
    );
  });

  it('FR50-UI-HTTP-7 알 수 없는 404를 빈 상태나 새 추출 가능 상태로 숨기지 않는다', () => {
    mocks.latestQuery.isError = true;
    mocks.latestQuery.error = {
      isAxiosError: true,
      response: { status: 404, data: { code: 'UNKNOWN_NOT_FOUND' } },
    };

    render(
      <KeywordExtractionPanel
        pageId={91}
        versionId={401}
      />
    );

    expect(
      screen.getByText(
        '개념 후보를 불러오지 못했어요. 저장된 노트와 기존 지도는 그대로예요.'
      )
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: '이 노트에서 개념 찾기' })
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 불러오기' })).toBeVisible();
  });

  const skipped: ExtractionStub = {
    runId: 9,
    pageId: 1,
    versionId: 2,
    status: 'SKIPPED_CONSENT',
    errorCode: 'AI_OVERSEAS_TRANSFER_NOT_GRANTED',
    keywordCount: 0,
    correctionRevision: 0,
    keywords: [],
  };
  const renderSkipped = () => {
    mocks.latestQuery.data = skipped;
    render(
      <KeywordExtractionPanel
        pageId={1}
        versionId={2}
      />
    );
  };

  it('T-FR50-U1 켠 학생은 동의 전에 건너뛴 판에서 개념 다시 찾기를 누를 수 있다', async () => {
    renderSkipped();
    await userEvent.click(
      screen.getByRole('button', { name: '개념 다시 찾기' })
    );
    expect(mocks.retry.mutate).toHaveBeenCalledWith(
      { pageId: 1, versionId: 2, reason: 'USER_RETRY' },
      expect.anything()
    );
  });

  it('T-FR50-U2 꺼진 학생은 단추 대신 켜기 안내를 본다', () => {
    consent.data = { granted: false };
    renderSkipped();
    expect(
      screen.getByText('AI 코멘트를 쓰려면 설정에서 켜 주세요')
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '개념 다시 찾기' })).toBeNull();
  });

  it('T-FR50-U3 설정을 못 읽으면 단추 대신 다시 불러오게 한다', async () => {
    consent.data = undefined;
    consent.isError = true;
    renderSkipped();
    expect(screen.queryByRole('button', { name: '개념 다시 찾기' })).toBeNull();
    await userEvent.click(
      screen.getByRole('button', { name: '다시 불러오기' })
    );
    expect(consent.refetch).toHaveBeenCalled();
  });

  it.each([
    ['꺼진 학생', { granted: false }],
    ['설정을 아직 못 읽은 때', undefined],
  ])(
    'T-FR50-U4 거절: 추출이 없는 판에서도 %s에게는 개념 찾기 단추를 내지 않는다',
    (_name, data) => {
      consent.data = data;
      mocks.latestQuery.isError = true;
      mocks.latestQuery.error = {
        isAxiosError: true,
        response: {
          status: 404,
          data: { code: 'KEYWORD_MAP_EXTRACTION_NOT_FOUND' },
        },
      };
      render(
        <KeywordExtractionPanel
          pageId={91}
          versionId={401}
        />
      );
      expect(
        screen.queryByRole('button', { name: '이 노트에서 개념 찾기' })
      ).toBeNull();
      expect(
        screen.queryByText('AI 코멘트를 쓰려면 설정에서 켜 주세요') !== null
      ).toBe(data?.granted === false);
    }
  );
});

describe('확인 대기 제안 알림', () => {
  const run = (state: string) => ({
    runId: 7001,
    pageId: 91,
    versionId: 401,
    status: 'SUCCEEDED',
    errorCode: null,
    keywordCount: 1,
    correctionRevision: 0,
    keywords: [
      { canonicalKey: 'dict:calculus:derivative', name: '미분', state },
    ],
  });

  it.each([
    ['PENDING_USER_CONFIRMATION', true],
    ['ACTIVE', false],
  ])('T-KM-PENDING-3 후보 상태 %s 를 지도 자리에 알린다', (state, expected) => {
    mocks.query.data = run(state) as never;
    const onPendingChange = vi.fn();
    render(
      <KeywordExtractionPanel
        pageId={91}
        initialRunId={7001}
        onPendingChange={onPendingChange}
      />
    );
    expect(onPendingChange).toHaveBeenLastCalledWith(expected);
  });
});
