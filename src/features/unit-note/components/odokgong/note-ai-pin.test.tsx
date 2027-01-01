import {
  type ConceptNoteComment,
  conceptNoteCommentRepository,
} from '@/entities/concept-note-comment';
import { collaborationApi } from '@/features/unit-note/api/collaboration-api';
import { closeAiPin } from '@/features/unit-note/lib/ai-pin-store';
import { markAiWait } from '@/features/unit-note/lib/ai-wait';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { AxiosError } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NoteAiPin } from './note-ai-pin';
import { PinHead } from './pin-head';

// 서버만 가짜로 두고 AI 코멘트 부품은 실제 것을 쓴다(가짜로 바꾸면 화면에서 빠진 것을 못 잡는다).
const base = {
  pageId: 7,
  versionId: 70,
  versionNo: 1,
  budgetPool: 'PROGRAM' as const,
  limit: 3,
  period: 'KST_DAY' as const,
};
const ready: ConceptNoteComment = {
  ...base,
  remaining: 2,
  retryAllowed: false,
  status: 'READY',
  commentId: 1,
  summary: '핵심을 잘 잡았어요',
  strengths: ['정의를 정확히 썼어요'],
  improvements: ['극한 기호를 붙여 보세요'],
  references: [],
  createdAt: '2026-12-27T00:00:00',
};
const notGenerated = (
  remaining: number,
  retryAllowed: boolean
): ConceptNoteComment => ({
  ...base,
  remaining,
  retryAllowed,
  status: 'NOT_GENERATED',
  commentId: null,
  summary: null,
  strengths: [],
  improvements: [],
  references: [],
  createdAt: null,
});

const screenWith = (
  comment: ConceptNoteComment,
  props: { hidden?: boolean; onToggle?: () => void } = {}
) => {
  vi.spyOn(collaborationApi, 'versions').mockResolvedValue([
    { id: 69, handwriting: null },
    { id: 70, handwriting: '{}' },
  ] as never);
  vi.spyOn(collaborationApi, 'pins').mockResolvedValue([]);
  vi.spyOn(conceptNoteCommentRepository, 'get').mockResolvedValue(comment);
  vi.spyOn(conceptNoteCommentRepository, 'getAiConsent').mockResolvedValue({
    granted: true,
  });
  const generate = vi
    .spyOn(conceptNoteCommentRepository, 'generate')
    .mockResolvedValue(ready);
  const onToggle = props.onToggle ?? vi.fn();
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <PinHead
        pageId={7}
        scope="student"
        hidden={props.hidden}
        onToggle={onToggle}
      />
      <NoteAiPin
        pageId={7}
        hidden={props.hidden}
        taken={[]}
      />
    </QueryClientProvider>
  );
  return { generate, onToggle, client };
};

describe('노트 보기 AI 핀(D-029a · D-112)', () => {
  afterEach(() => {
    closeAiPin();
    window.sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('T-NOTE-AIPIN-1 준비되면 종이에 AI 핀이 서고 핀과 머리 칩 모두 잘한 점·보충할 점 말풍선을 연다', async () => {
    screenWith(ready);
    const pin = await screen.findByRole('button', { name: 'AI 핀' });
    expect(screen.queryByTestId('note-ai-bubble')).toBeNull();
    fireEvent.click(pin);
    expect(screen.getByText('정의를 정확히 썼어요')).toBeInTheDocument();
    expect(screen.getByText('극한 기호를 붙여 보세요')).toBeInTheDocument();
    fireEvent.click(pin);
    expect(screen.queryByTestId('note-ai-bubble')).toBeNull();
    fireEvent.click(screen.getByTestId('note-pin-head'));
    expect(screen.getByTestId('note-ai-bubble')).toHaveTextContent(
      '핵심을 잘 잡았어요'
    );
  });

  it('T-NOTE-AIPIN-15 긴 코멘트는 아래 칸만 넘겨 머리의 닫기가 남는다', async () => {
    screenWith(ready);
    fireEvent.click(await screen.findByRole('button', { name: 'AI 핀' }));
    const bubble = screen.getByTestId('note-ai-bubble');
    const body = screen.getByTestId('note-ai-bubble-body');
    expect(body.className).toContain('overflow-y-auto');
    expect(bubble.className).not.toContain('overflow-y-auto');
    expect(body).not.toContainElement(
      within(bubble).getByRole('button', { name: '닫기' })
    );
  });

  it("T-NOTE-AIPIN-2 '핀 표시 끄기' 는 AI 핀과 말풍선도 감추고, 감춘 채 칩을 누르면 표시를 켠다", async () => {
    const { onToggle } = screenWith(ready, { hidden: true });
    const chip = await screen.findByText('AI 핀 1');
    expect(screen.queryByTestId('pin-marker')).toBeNull();
    fireEvent.click(chip);
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('note-ai-bubble')).toBeNull();
  });

  it('T-NOTE-AIPIN-3 요청 전 쪽은 칩에서만 요청하고 남은 횟수는 서버 값을 쓴다', async () => {
    const { generate } = screenWith(notGenerated(2, true));
    fireEvent.click(await screen.findByText('AI 코멘트 요청'));
    expect(screen.queryByTestId('pin-marker')).toBeNull();
    expect(screen.getByText('오늘 2/3회 남음')).toBeInTheDocument();
    fireEvent.click(
      within(screen.getByTestId('note-ai-bubble')).getByRole('button', {
        name: 'AI 코멘트 요청',
      })
    );
    await waitFor(() => expect(generate).toHaveBeenCalledWith(7, 70));
  });

  it('T-NOTE-AIPIN-4 방금 저장해 서버가 요청 중이면 AI 읽는 중이고 눌러도 요청하지 않는다', async () => {
    markAiWait('page:7');
    const { generate } = screenWith(notGenerated(2, true));
    fireEvent.click(await screen.findByText('AI 읽는 중'));
    expect(screen.getByRole('status')).toHaveTextContent('읽고 있어요');
    expect(screen.queryByRole('button', { name: /요청/ })).toBeNull();
    expect(generate).not.toHaveBeenCalled();
  });

  it('T-NOTE-AIPIN-5 하루 횟수를 다 쓰면 단추를 잠그고 풀리는 때를 적는다', async () => {
    markAiWait('page:7');
    screenWith(notGenerated(0, false));
    fireEvent.click(await screen.findByText('오늘 AI 3/3'));
    expect(screen.getByRole('status')).toHaveTextContent('내일 0시(한국 시각)');
    expect(
      within(screen.getByTestId('note-ai-bubble')).getByRole('button', {
        name: 'AI 코멘트 요청',
      })
    ).toBeDisabled();
  });

  it('T-NOTE-AIPIN-6 요청이 실패하면 칩이 AI 다시 요청이 되고 말풍선 단추로 다시 보낸다', async () => {
    const { generate } = screenWith(notGenerated(2, true));
    generate.mockRejectedValueOnce(new Error('boom'));
    fireEvent.click(await screen.findByText('AI 코멘트 요청'));
    const bubble = () => within(screen.getByTestId('note-ai-bubble'));
    fireEvent.click(bubble().getByRole('button', { name: 'AI 코멘트 요청' }));
    expect(await screen.findByText('AI 다시 요청')).toBeInTheDocument();
    fireEvent.click(
      bubble().getByRole('button', { name: 'AI 코멘트 다시 요청' })
    );
    await waitFor(() => expect(generate).toHaveBeenCalledTimes(2));
  });

  it('T-NOTE-AIPIN-7 Esc 로 말풍선이 닫히고, 종이에 펜을 대면 비켜 준다', async () => {
    screenWith(ready);
    const pin = await screen.findByRole('button', { name: 'AI 핀' });
    fireEvent.click(pin);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByTestId('note-ai-bubble')).toBeNull();
    fireEvent.click(pin);
    const canvas = document.body.appendChild(document.createElement('canvas'));
    canvas.setAttribute('data-drawing-surface', '');
    fireEvent.pointerDown(canvas, { button: 0 });
    expect(screen.queryByTestId('note-ai-bubble')).toBeNull();
    canvas.remove();
  });

  it('T-NOTE-AIPIN-8 상태를 못 읽으면 칩이 남고 다시 불러올 수 있다', async () => {
    screenWith(ready);
    const get = vi
      .mocked(conceptNoteCommentRepository.get)
      .mockRejectedValue(new Error('boom'));
    const chip = await screen.findByText('AI 다시 확인');
    get.mockResolvedValue(ready);
    fireEvent.click(chip);

    fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }));
    expect(await screen.findByText('AI 핀 1')).toBeInTheDocument();
  });

  it('T-NOTE-AIPIN-9 저장 직후의 AI 읽는 중은 90초가 지나면 손 요청으로 바뀐다', async () => {
    window.sessionStorage.setItem(
      'ai-wait:page:7',
      String(Date.now() - 89_000)
    );
    screenWith(notGenerated(2, true));
    expect(await screen.findByText('AI 읽는 중')).toBeInTheDocument();
    expect(
      await screen.findByText('AI 코멘트 요청', undefined, { timeout: 4000 })
    ).toBeInTheDocument();
  });

  it('T-NOTE-AIPIN-12 기다리는 중에 다시 저장하면 새 끝 시각까지 읽는 중이고, 그 뒤 손 요청이 된다', async () => {
    const savedAgo = (ms: number) =>
      window.sessionStorage.setItem('ai-wait:page:7', String(Date.now() - ms));
    savedAgo(89_000);
    const { client } = screenWith(notGenerated(2, true));
    expect(await screen.findByText('AI 읽는 중')).toBeInTheDocument();
    // 첫 타이머가 울리기 전에 다시 저장: 끝이 3초 뒤로 밀리고 새 판이 생긴다.
    savedAgo(87_000);
    vi.mocked(collaborationApi.versions).mockResolvedValue([
      { id: 71 },
    ] as never);
    await client.invalidateQueries({
      queryKey: ['unit-note', 'page-versions', 7],
    });
    await new Promise((resolve) => setTimeout(resolve, 1700));
    expect(screen.getByText('AI 읽는 중')).toBeInTheDocument();
    expect(
      await screen.findByText('AI 코멘트 요청', undefined, { timeout: 4000 })
    ).toBeInTheDocument();
  });

  it('T-NOTE-AIPIN-13 이미 읽는 중이라는 거절은 잠그지 않고 다시 조회해 읽는 중을 보인다', async () => {
    const { generate } = screenWith(notGenerated(2, true));
    generate.mockRejectedValueOnce(
      new AxiosError('conflict', undefined, undefined, undefined, {
        status: 409,
        data: { errorCode: 'CONCEPT_NOTE_COMMENT_IN_PROGRESS' },
      } as never)
    );
    fireEvent.click(await screen.findByText('AI 코멘트 요청'));
    vi.mocked(conceptNoteCommentRepository.get).mockResolvedValue({
      ...notGenerated(2, false),
      status: 'IN_PROGRESS',
    } as ConceptNoteComment);
    fireEvent.click(
      within(screen.getByTestId('note-ai-bubble')).getByRole('button', {
        name: 'AI 코멘트 요청',
      })
    );
    expect(await screen.findByText('AI 읽는 중')).toBeInTheDocument();
    expect(screen.queryByText('AI 안내')).toBeNull();
  });

  it('T-NOTE-AIPIN-16 서버가 동의 꺼짐으로 거절하면 켜기 안내를 보이고, 켜면 그 자리에서 요청한다', async () => {
    const { generate } = screenWith(notGenerated(3, true));
    generate.mockRejectedValueOnce(
      new AxiosError('x', '422', undefined, undefined, {
        data: { errorCode: 'CONCEPT_NOTE_COMMENT_CONSENT_REQUIRED' },
      } as never)
    );
    let granted = true;
    vi.mocked(conceptNoteCommentRepository.getAiConsent).mockImplementation(
      async () => ({ granted })
    );
    vi.spyOn(conceptNoteCommentRepository, 'setAiConsent').mockImplementation(
      async (next) => ({ granted: (granted = next) })
    );
    fireEvent.click(await screen.findByTestId('note-ai-chip'));
    const bubble = () => screen.getByTestId('note-ai-bubble');
    const ask = await within(
      await screen.findByTestId('note-ai-bubble')
    ).findByRole('button', { name: 'AI 코멘트 요청' });
    granted = false;
    fireEvent.click(ask);
    await waitFor(() =>
      expect(bubble()).toHaveTextContent(
        'AI 코멘트를 쓰려면 설정에서 켜 주세요'
      )
    );
    expect(bubble()).not.toHaveTextContent('불러오지 못했어요');

    fireEvent.click(
      within(bubble()).getByRole('button', { name: 'AI 코멘트 켜기' })
    );
    fireEvent.click(
      await within(bubble()).findByRole('button', { name: 'AI 코멘트 요청' })
    );
    await waitFor(() => expect(generate).toHaveBeenCalledTimes(2));
  });

  it('T-NOTE-AIPIN-14 위에 확대 창이 열려 있으면 Esc 는 말풍선을 닫지 않는다', async () => {
    screenWith(ready);
    fireEvent.click(await screen.findByRole('button', { name: 'AI 핀' }));
    const zoom = document.body.appendChild(document.createElement('div'));
    zoom.setAttribute('role', 'dialog');
    zoom.setAttribute('aria-modal', 'true');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.getByTestId('note-ai-bubble')).toBeInTheDocument();
    zoom.remove();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByTestId('note-ai-bubble')).toBeNull();
  });

  it('T-AICON-PIN-1 꺼진 학생은 요청 단추 대신 켜기 안내를 보고, 켜면 그 자리에서 요청한다', async () => {
    const { generate } = screenWith(notGenerated(3, true));
    let granted = false;
    vi.mocked(conceptNoteCommentRepository.getAiConsent).mockImplementation(
      async () => ({ granted })
    );
    const enable = vi
      .spyOn(conceptNoteCommentRepository, 'setAiConsent')
      .mockImplementation(async (value) => {
        granted = value;
        return { granted };
      });
    // 꺼진 채 저장해 '읽는 중' 표시가 남아 있어도 켠 뒤 요청이 막히지 않는다.
    markAiWait('page:7');
    const chip = await screen.findByText('AI 코멘트 켜기');
    expect(screen.queryByText('AI 읽는 중')).toBeNull();
    fireEvent.click(chip);
    const bubble = screen.getByTestId('note-ai-bubble');
    expect(bubble).toHaveTextContent('설정에서 켜 주세요');
    expect(
      within(bubble).queryByRole('button', { name: 'AI 코멘트 요청' })
    ).toBeNull();
    expect(generate).not.toHaveBeenCalled();
    fireEvent.click(
      within(bubble).getByRole('button', { name: 'AI 코멘트 켜기' })
    );
    fireEvent.click(
      await within(bubble).findByRole('button', { name: 'AI 코멘트 요청' })
    );
    expect(enable.mock.calls[0]?.[0]).toBe(true);
    await waitFor(() => expect(generate).toHaveBeenCalledWith(7, 70));
  });

  it('T-AICON-PIN-2 꺼도 이미 만든 코멘트는 그대로 보인다', async () => {
    screenWith(ready);
    vi.mocked(conceptNoteCommentRepository.getAiConsent).mockResolvedValue({
      granted: false,
    });
    fireEvent.click(await screen.findByRole('button', { name: 'AI 핀' }));
    expect(screen.getByText('정의를 정확히 썼어요')).toBeInTheDocument();
    expect(screen.queryByTestId('ai-consent-prompt')).toBeNull();
  });

  it('T-AICON-PIN-3 설정을 못 읽으면 요청 단추를 내지 않는다', async () => {
    screenWith(notGenerated(3, true));
    vi.mocked(conceptNoteCommentRepository.getAiConsent).mockRejectedValue(
      new Error('network')
    );
    fireEvent.click(await screen.findByText('AI 다시 확인'));
    const bubble = screen.getByTestId('note-ai-bubble');
    expect(bubble).toHaveTextContent('설정을 확인하지 못했어요');
    expect(
      within(bubble).queryByRole('button', { name: 'AI 코멘트 요청' })
    ).toBeNull();
  });

  it('T-AICON-PIN-4 꺼진 학생이 오늘 한도를 다 썼으면 켜기 안내보다 그 이유를 먼저 본다', async () => {
    screenWith(notGenerated(0, false));
    vi.mocked(conceptNoteCommentRepository.getAiConsent).mockResolvedValue({
      granted: false,
    });
    fireEvent.click(await screen.findByText('오늘 AI 3/3'));
    const bubble = screen.getByTestId('note-ai-bubble');
    expect(bubble).toHaveTextContent('오늘 AI 코멘트를 다 썼어요');
    expect(bubble).not.toHaveTextContent('설정에서 켜 주세요');
    expect(screen.queryByText('AI 코멘트 켜기')).toBeNull();
  });

  it('T-AICON-PIN-5 꺼진 학생의 대상이 아닌 노트도 켜기 안내 대신 그 이유를 본다', async () => {
    screenWith({
      ...notGenerated(0, false),
      budgetPool: 'FREE',
      period: 'ACCOUNT_FIRST_NOTE',
      limit: 1,
    });
    vi.mocked(conceptNoteCommentRepository.getAiConsent).mockResolvedValue({
      granted: false,
    });
    fireEvent.click(await screen.findByText('AI 안내'));
    const bubble = screen.getByTestId('note-ai-bubble');
    expect(bubble).toHaveTextContent(
      '무료 AI 의견은 첫 개념노트를 처음 저장한 내용에만 한 번'
    );
    expect(bubble).not.toHaveTextContent('설정에서 켜 주세요');
  });
});
