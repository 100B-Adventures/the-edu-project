import { TutorialEditSlot } from '@/features/tutorial/components/tutorial-edit-slot';
import { TutorialGuide } from '@/features/tutorial/components/tutorial-guide';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  complete: vi.fn(),
  skip: vi.fn(),
  quit: vi.fn(),
  pause: vi.fn(),
  resume: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/student/unit-notes/new',
}));
vi.mock('@/features/tutorial/api/tutorial.repository', () => ({
  tutorialRepository: mocks,
}));

const OPEN = { status: 'OPEN', steps: [], totalExp: 0, ready: [] };

const wrap = (withSlot: boolean) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      {withSlot && (
        <header data-testid="edit-shell-header">
          <TutorialEditSlot />
        </header>
      )}
      <TutorialGuide />
    </QueryClientProvider>
  );
};

describe('T-TUT-CHIP 편집 화면에서는 서랍을 띄우지 않고 머리줄의 작은 표시 하나만 둔다 (QA b06295b 3번)', () => {
  beforeEach(() => {
    Object.values(mocks).forEach((fn) => fn.mockReset());
    mocks.complete.mockResolvedValue(false);
    mocks.pause.mockResolvedValue(undefined);
    mocks.get.mockResolvedValue(OPEN);
  });
  afterEach(() => vi.unstubAllEnvs());

  it('T-TUT-CHIP-1 편집 화면: 표시는 머리줄 안에 있고 목록은 자동으로 펼쳐지지 않는다', async () => {
    wrap(true);
    const chip = await screen.findByTestId('tutorial-chip');
    expect(screen.getByTestId('edit-shell-header')).toContainElement(chip);
    expect(chip).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('tutorial-guide')).toBeNull();
  });

  it('T-TUT-CHIP-2 학생이 표시를 눌렀을 때만 목록이 펼쳐지고, 접기로 다시 접힌다', async () => {
    const user = userEvent.setup();
    wrap(true);
    await user.click(await screen.findByTestId('tutorial-chip'));
    expect(await screen.findByTestId('tutorial-guide')).toBeVisible();
    await user.click(screen.getByRole('button', { name: '접기' }));
    expect(screen.queryByTestId('tutorial-guide')).toBeNull();
  });

  it('T-TUT-CHIP-3 편집 화면이 아니면 아래 서랍이 그대로 뜬다', async () => {
    wrap(false);
    expect(await screen.findByTestId('tutorial-guide')).toBeVisible();
    expect(screen.queryByTestId('tutorial-chip')).toBeNull();
  });

  it('T-TUT-CHIP-4 "다음에 계속하기" 를 누르면 서버 응답을 기다리지 않고 바로 화면에서 사라진다', async () => {
    const user = userEvent.setup();
    mocks.pause.mockReturnValue(new Promise(() => {}));
    wrap(false);
    await user.click(
      await screen.findByRole('button', { name: '다음에 계속하기' })
    );
    await waitFor(() =>
      expect(screen.queryByTestId('tutorial-guide')).toBeNull()
    );
    expect(mocks.pause).toHaveBeenCalled();
  });

  it('T-TUT-OFF-1 NEXT_PUBLIC_MVPH_TUTORIAL=off 면 서랍·표시·조회를 모두 만들지 않는다', async () => {
    vi.stubEnv('NEXT_PUBLIC_MVPH_TUTORIAL', 'off');
    wrap(true);
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.queryByTestId('tutorial-chip')).toBeNull();
    expect(screen.queryByTestId('tutorial-guide')).toBeNull();
    expect(mocks.get).not.toHaveBeenCalled();
  });
});
