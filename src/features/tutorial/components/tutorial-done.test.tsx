import { shellRepository } from '@/entities/shell';
import { backendExtras } from '@/features/mvp-h-slice3/api/backend-extras';
import { slice3Repository } from '@/features/mvp-h-slice3/api/slice3.repository';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { tutorialRepository } from '../api/tutorial.repository';
import { TutorialDone } from './tutorial-done';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const view = {
  status: 'OPEN' as const,
  steps: [
    { step: 1, state: 'DONE', exp: 10 },
    { step: 5, state: 'DONE', exp: 20 },
  ],
  totalExp: 30,
};

const request = (status: string) => ({
  id: 1,
  studentName: '',
  teacherName: '',
  message: '',
  preferredTime: null,
  status,
  declineReason: null,
});

const level = (ready: boolean) => ({
  id: 41,
  takenAt: '',
  status: 'DONE',
  ready,
  resultCode: null,
  summary: null,
  expectedGrade: null,
  targetGrade: null,
});

const setup = (
  over: {
    track?: 'FREE' | 'ONE' | 'PAID';
    room?: number | null;
    program?: boolean;
    requests?: ReturnType<typeof request>[];
    tests?: ReturnType<typeof level>[];
  } = {}
) => {
  vi.spyOn(shellRepository, 'getTrack').mockResolvedValue({
    track: over.track ?? 'FREE',
    primaryStudyRoomId: over.room ?? null,
    studyRoomCount: over.room ? 1 : 0,
  });
  vi.spyOn(slice3Repository, 'programOrNull').mockResolvedValue(
    over.program ? ({} as never) : null
  );
  vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue(
    over.requests ?? []
  );
  vi.spyOn(backendExtras, 'myLevelTests').mockResolvedValue(over.tests ?? []);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TutorialDone view={view} />
    </QueryClientProvider>
  );
};

const next = async (label: string) => {
  await waitFor(() =>
    expect(screen.getByTestId('tutorial-done-next').textContent).toBe(label)
  );
  return screen.getByTestId('tutorial-done-next');
};

describe('TUT-DONE-CTA 튜토리얼 끝 화면 다음 행동 (PRD AC-61j, 유형별)', () => {
  beforeEach(() => {
    push.mockReset();
    vi.restoreAllMocks();
    vi.spyOn(tutorialRepository, 'complete').mockResolvedValue(true);
    vi.spyOn(tutorialRepository, 'pause').mockResolvedValue();
  });

  it('TUT-DONE-CTA-1 무료 학생은 레벨 테스트 받기를 누르면 완료 저장 뒤 /level?entry=tutorial 로 간다', async () => {
    setup();
    fireEvent.click(await next('레벨 테스트 받기'));
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/level?entry=tutorial')
    );
    expect(tutorialRepository.complete).toHaveBeenCalledWith(7);
  });

  it('TUT-DONE-CTA-2 레벨 테스트를 이미 마친 무료 학생은 내 레벨 결과 보기 = /level?result=번호', async () => {
    setup({ tests: [level(true)] });
    fireEvent.click(await next('내 레벨 결과 보기'));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/level?result=41'));
  });

  it('TUT-DONE-CTA-3 1:1 승인 전 학생은 승인 기다리는 방으로 = 대기 화면', async () => {
    setup({ requests: [request('PENDING')] });
    fireEvent.click(await next('승인 기다리는 방으로'));
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/teachers/jo-sungjin')
    );
  });

  it('TUT-DONE-CTA-4 1:1 승인 뒤 학생은 스터디룸 가기 = 1:1 수업 화면(t.lesson)', async () => {
    setup({ track: 'ONE', room: 12, requests: [request('ACCEPTED')] });
    fireEvent.click(await next('스터디룸 가기'));
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/study-rooms/12/lesson')
    );
  });

  it('TUT-DONE-CTA-5 58일 결제자는 오늘 할 일 = 내 학습', async () => {
    setup({ track: 'PAID', program: true });
    fireEvent.click(await next('오늘 할 일'));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/dashboard/student'));
  });

  it('TUT-DONE-CTA-6 읽어 오는 동안은 단추를 누를 수 없고 불러오는 중으로 보인다(엉뚱한 곳으로 가지 않는다)', () => {
    vi.spyOn(shellRepository, 'getTrack').mockReturnValue(
      new Promise(() => undefined)
    );
    vi.spyOn(slice3Repository, 'programOrNull').mockResolvedValue(null);
    vi.spyOn(backendExtras, 'myLessonRequests').mockResolvedValue([]);
    vi.spyOn(backendExtras, 'myLevelTests').mockResolvedValue([]);
    render(
      <QueryClientProvider client={new QueryClient()}>
        <TutorialDone view={view} />
      </QueryClientProvider>
    );
    const button = screen.getByTestId('tutorial-done-next');
    expect(button.textContent).toBe('불러오는 중');
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('TUT-DONE-FAIL 완료 저장 실패 (회귀 방지)', () => {
  beforeEach(() => {
    push.mockReset();
    vi.restoreAllMocks();
    vi.spyOn(tutorialRepository, 'pause').mockResolvedValue();
  });

  it('TUT-DONE-FAIL-1 완료 저장이 실패하면(false) 이동하지 않고 화면에 남아 다시 누르라는 안내를 보인다', async () => {
    vi.spyOn(tutorialRepository, 'complete').mockResolvedValue(false);
    setup();
    fireEvent.click(await next('레벨 테스트 받기'));
    await waitFor(() =>
      expect(screen.getByTestId('tutorial-done-failed')).toBeTruthy()
    );
    expect(push).not.toHaveBeenCalled();
    expect(screen.getByTestId('tutorial-done')).toBeTruthy();
  });

  it('TUT-DONE-FAIL-2 네트워크 오류로 던져도 이동하지 않고, 다시 눌러 성공하면 그때 이동한다', async () => {
    const complete = vi
      .spyOn(tutorialRepository, 'complete')
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValue(true);
    setup();
    fireEvent.click(await next('레벨 테스트 받기'));
    await waitFor(() =>
      expect(screen.getByTestId('tutorial-done-failed')).toBeTruthy()
    );
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('tutorial-done-next'));
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/level?entry=tutorial')
    );
    expect(complete).toHaveBeenCalledTimes(2);
  });
});
