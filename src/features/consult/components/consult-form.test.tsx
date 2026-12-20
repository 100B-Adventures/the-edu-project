import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import { ConsultForm } from './consult-form';

const mocks = vi.hoisted(() => ({
  createLead: vi.fn(),
  getCaseList: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(''),
}));
vi.mock('@/shared/lib/analytics', () => ({ trackLeadConversion: vi.fn() }));
vi.mock('@/entities/consultation-lead', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/entities/consultation-lead')>()),
  repository: mocks,
}));

const renderIt = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ConsultForm />
    </QueryClientProvider>
  );

const fill = async () => {
  fireEvent.click(screen.getByRole('button', { name: '문제를 못 풀어요' }));
  fireEvent.change(screen.getByPlaceholderText(/개념 강의는 다 들었는데/), {
    target: {
      value:
        '김민서입니다. 한빛학원 숙제만 하다가 하루가 끝나요. 어디서부터 해야 할지 몰라요.',
    },
  });
  fireEvent.change(screen.getByPlaceholderText('예: 2010'), {
    target: { value: '2009' },
  });
  fireEvent.change(screen.getByPlaceholderText('어떻게 불러드릴까요?'), {
    target: { value: '김민서' },
  });
  fireEvent.change(screen.getByPlaceholderText('휴대폰 번호 또는 이메일'), {
    target: { value: '010-1234-5678' },
  });
  fireEvent.click(screen.getAllByRole('checkbox').at(-1)!);
};

describe('고민 올리기 폼 (시안 pub.worry · D-149)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createLead.mockResolvedValue({ receiptNo: 'CL-20261205-AAAA' });
    mocks.getCaseList.mockResolvedValue({
      content: [],
      number: 0,
      size: 10,
      totalElements: 0,
    });
  });

  test('CF-01 시안의 고민 종류 칩 5개와 연락처·출생연도 칸이 함께 있다(D-149)', () => {
    renderIt();
    for (const t of [
      '개념이 안 잡혀요',
      '문제를 못 풀어요',
      '공부 방법',
      '시간 관리',
      '시험 불안',
    ]) {
      expect(screen.getByRole('button', { name: t })).toBeTruthy();
    }
    expect(screen.getByPlaceholderText('휴대폰 번호 또는 이메일')).toBeTruthy();
    expect(screen.getByPlaceholderText('예: 2010')).toBeTruthy();
  });

  test('CF-02 공개에 동의하면 올리기 전에 이름·학원을 지운 글을 먼저 보여 주고 아직 접수하지 않는다', async () => {
    renderIt();
    await fill();
    fireEvent.click(
      screen.getByRole('checkbox', { name: /공개 글로 올리는 데 동의/ })
    );
    const primary = await screen.findByRole('button', {
      name: '바꾼 글 보고 올리기',
    });
    await waitFor(() => expect(primary).not.toBeDisabled());
    fireEvent.click(primary);
    const masked = await screen.findByTestId('consult-preview-masked');
    expect(masked.textContent).not.toMatch(/김민서|한빛학원/);
    expect(mocks.createLead).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: '이대로 올리기' }));
    await waitFor(() => expect(mocks.createLead).toHaveBeenCalledTimes(1));
    expect(mocks.createLead.mock.calls[0]?.[0]).toMatchObject({
      topic: '문제를 못 풀어요',
      consentPublish: true,
      consentPrivacy: true,
      contact: '010-1234-5678',
      birthYear: 2009,
    });
    expect(await screen.findByTestId('consult-sent')).toHaveTextContent(
      '답은 공개 글로 와요'
    );
  });

  test('CF-03 공개에 동의하지 않으면 미리보기 없이 비공개로 바로 접수한다', async () => {
    renderIt();
    await fill();
    const primary = await screen.findByRole('button', {
      name: '비공개로 고민 남기기',
    });
    await waitFor(() => expect(primary).not.toBeDisabled());
    fireEvent.click(primary);
    await waitFor(() => expect(mocks.createLead).toHaveBeenCalledTimes(1));
    expect(mocks.createLead.mock.calls[0]?.[0]).toMatchObject({
      consentPublish: false,
    });
    expect(await screen.findByTestId('consult-sent')).toHaveTextContent(
      '비공개로만 답해요'
    );
  });

  test('CF-04 고치기를 누르면 폼으로 돌아가 접수하지 않는다', async () => {
    renderIt();
    await fill();
    fireEvent.click(
      screen.getByRole('checkbox', { name: /공개 글로 올리는 데 동의/ })
    );
    const primary = await screen.findByRole('button', {
      name: '바꾼 글 보고 올리기',
    });
    await waitFor(() => expect(primary).not.toBeDisabled());
    fireEvent.click(primary);
    fireEvent.click(await screen.findByRole('button', { name: '고치기' }));
    expect(
      await screen.findByRole('button', { name: '바꾼 글 보고 올리기' })
    ).toBeTruthy();
    expect(mocks.createLead).not.toHaveBeenCalled();
  });

  test('CF-05 시안의 학년·과목 칸은 선택이고, 적으면 접수 글 맨 앞 한 줄로 실려 간다(서버에 칸이 없어서)', async () => {
    renderIt();
    await fill();
    fireEvent.change(screen.getByPlaceholderText('예: 고2 · 수학'), {
      target: { value: '고2 · 수학' },
    });
    const primary = await screen.findByRole('button', {
      name: '비공개로 고민 남기기',
    });
    await waitFor(() => expect(primary).not.toBeDisabled());
    fireEvent.click(primary);
    await waitFor(() => expect(mocks.createLead).toHaveBeenCalledTimes(1));
    expect(mocks.createLead.mock.calls[0]?.[0].message).toMatch(
      /^\[학년·과목\] 고2 · 수학\n/
    );
  });

  test('CF-06 학년·과목을 비워도 접수되고 글에는 아무것도 덧붙지 않는다', async () => {
    renderIt();
    await fill();
    const primary = await screen.findByRole('button', {
      name: '비공개로 고민 남기기',
    });
    await waitFor(() => expect(primary).not.toBeDisabled());
    fireEvent.click(primary);
    await waitFor(() => expect(mocks.createLead).toHaveBeenCalledTimes(1));
    expect(mocks.createLead.mock.calls[0]?.[0].message).not.toContain(
      '[학년·과목]'
    );
  });

  test('CF-07 공개 동의 체크는 고민 글 바로 아래(시안 순서)에 있고 연락처 칸보다 위다', () => {
    renderIt();
    const consent = screen.getAllByRole('checkbox')[0]!;
    const contact = screen.getByPlaceholderText('휴대폰 번호 또는 이메일');
    expect(
      consent.compareDocumentPosition(contact) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  test('CF-08 경계: 1000자 글에 학년·과목을 적으면 서버 한도(1000자)를 넘으므로 폼에서 막고 안내한다', async () => {
    renderIt();
    await fill();
    fireEvent.change(screen.getByPlaceholderText(/개념 강의는 다 들었는데/), {
      target: { value: '가'.repeat(1000) },
    });
    fireEvent.change(screen.getByPlaceholderText('예: 고2 · 수학'), {
      target: { value: '고2 · 수학' },
    });
    expect(await screen.findByText(/합쳐 1000자 이내/)).toBeTruthy();
    expect(
      screen.getByRole('button', { name: '비공개로 고민 남기기' })
    ).toBeDisabled();
    expect(mocks.createLead).not.toHaveBeenCalled();
  });

  test('CF-09 경계: 학년·과목을 지우면 1000자 글은 그대로 접수 가능하다', async () => {
    renderIt();
    await fill();
    fireEvent.change(screen.getByPlaceholderText(/개념 강의는 다 들었는데/), {
      target: { value: '가'.repeat(1000) },
    });
    const primary = await screen.findByRole('button', {
      name: '비공개로 고민 남기기',
    });
    await waitFor(() => expect(primary).not.toBeDisabled());
  });
});
