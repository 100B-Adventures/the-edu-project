import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { slice3Repository } from '../../api/slice3.repository';
import type { Declaration } from '../../model/types';
import { DeclarationComposer } from './declaration-composer';

const base = {
  id: 5,
  kind: 'RESOLVE',
  body: '한 줄',
  redactedPreview: '한 줄',
  visibility: 'PRIVATE',
  evalStatus: 'NONE',
  evaluation: null,
} as Declaration;

const writeAndPublish = async (published: Declaration) => {
  vi.spyOn(slice3Repository, 'createDeclaration').mockResolvedValue(base);
  vi.spyOn(slice3Repository, 'publishDeclaration').mockResolvedValue(published);
  render(
    <DeclarationComposer
      kind="RESOLVE"
      onKindChange={() => undefined}
      onChanged={() => undefined}
    />
  );
  fireEvent.change(screen.getByLabelText('자기선언 한 줄과 본문'), {
    target: { value: '한 줄' },
  });
  fireEvent.click(screen.getByRole('button', { name: /공개하고 다짐하기/ }));
};

describe('자기선언 공개 운영 승인(AC-87e, 시안 declare~pend-1)', () => {
  it('T-DCL-PEND-1 공개 요청 뒤 승인 전에는 "운영 확인 뒤 보여요"와 내리기만 보이고 "익명 공개 중"은 없다', async () => {
    await writeAndPublish({
      ...base,
      visibility: 'PUBLIC_ANON',
      approved: false,
    });
    expect(await screen.findByTestId('declare-pending')).toBeVisible();
    expect(screen.getByText('운영 확인 뒤 보여요')).toBeVisible();
    expect(screen.queryByText('익명 공개 중')).not.toBeInTheDocument();
  });
  it('T-DCL-PEND-2 내리기를 누르면 나만 보기 요청을 보내고 승인 대기 칸이 사라진다', async () => {
    const unpublish = vi
      .spyOn(slice3Repository, 'unpublishDeclaration')
      .mockResolvedValue(base);
    await writeAndPublish({
      ...base,
      visibility: 'PUBLIC_ANON',
      approved: false,
    });
    fireEvent.click(await screen.findByTestId('declare-unpublish'));
    await waitFor(() => expect(unpublish).toHaveBeenCalledWith(5));
    await waitFor(() =>
      expect(screen.queryByTestId('declare-pending')).not.toBeInTheDocument()
    );
  });
  it('T-DCL-PEND-3 승인된 글만 "익명 공개 중"으로 보인다', async () => {
    await writeAndPublish({
      ...base,
      visibility: 'PUBLIC_ANON',
      approved: true,
    });
    expect((await screen.findAllByText('익명 공개 중')).length).toBeGreaterThan(
      0
    );
    expect(screen.queryByTestId('declare-pending')).not.toBeInTheDocument();
  });
});

describe('저장 중 표시', () => {
  it.each([
    ['나만 보기로 저장', '공개하고 다짐하기'],
    ['공개하고 다짐하기', '나만 보기로 저장'],
  ])(
    'T-DCL-BUSY %s 를 누르면 그 버튼만 회전하고 둘 다 잠긴다',
    (pressed, other) => {
      vi.spyOn(slice3Repository, 'createDeclaration').mockReturnValue(
        new Promise<Declaration>(() => undefined)
      );
      render(
        <DeclarationComposer
          kind="RESOLVE"
          onKindChange={() => undefined}
          onChanged={() => undefined}
        />
      );
      fireEvent.change(screen.getByLabelText('자기선언 한 줄과 본문'), {
        target: { value: '한 줄' },
      });
      fireEvent.click(screen.getByRole('button', { name: pressed }));
      const busy = screen.getByRole('button', { name: pressed });
      const idle = screen.getByRole('button', { name: other });
      expect(busy).toHaveAttribute('aria-busy', 'true');
      expect(idle).not.toHaveAttribute('aria-busy');
      expect(busy).toBeDisabled();
      expect(idle).toBeDisabled();
    }
  );
});

describe('저장한 글의 공개 버튼', () => {
  const saveThen = async () => {
    const create = vi
      .spyOn(slice3Repository, 'createDeclaration')
      .mockResolvedValueOnce(base);
    render(
      <DeclarationComposer
        kind="RESOLVE"
        onKindChange={() => undefined}
        onChanged={() => undefined}
      />
    );
    const write = () =>
      fireEvent.change(screen.getByLabelText('자기선언 한 줄과 본문'), {
        target: { value: '한 줄' },
      });
    write();
    fireEvent.click(screen.getByRole('button', { name: '나만 보기로 저장' }));
    const publish = await screen.findByRole('button', {
      name: '익명으로 공개하기',
    });
    await waitFor(() => expect(publish).toBeEnabled());
    return { create, write, publish };
  };

  it('T-DCL-BUSY-3 저장 중에는 익명으로 공개하기가 잠긴다', async () => {
    const { create, write, publish } = await saveThen();
    create.mockReturnValue(new Promise<Declaration>(() => undefined));
    write();
    fireEvent.click(screen.getByRole('button', { name: '나만 보기로 저장' }));
    expect(publish).toBeDisabled();
  });

  it('T-DCL-BUSY-4 익명으로 공개하기를 누르면 위쪽 공개 버튼은 돌지 않는다', async () => {
    const { publish } = await saveThen();
    vi.spyOn(slice3Repository, 'publishDeclaration').mockReturnValue(
      new Promise<Declaration>(() => undefined)
    );
    fireEvent.click(publish);
    expect(publish).toHaveAttribute('aria-busy', 'true');
    expect(
      screen.getByRole('button', { name: '공개하고 다짐하기' })
    ).not.toHaveAttribute('aria-busy');
  });
});

describe('겹치는 요청과 공개 실패', () => {
  const pending = {
    ...base,
    visibility: 'PUBLIC_ANON',
    approved: false,
  } as Declaration;

  it('T-DCL-RACE-1 내리는 중에는 주간 기록 체크가 옛 공개 상태를 보내지 않는다', async () => {
    await writeAndPublish(pending);
    vi.spyOn(slice3Repository, 'unpublishDeclaration').mockReturnValue(
      new Promise<Declaration>(() => undefined)
    );
    const weekly = vi
      .spyOn(slice3Repository, 'setDeclarationWeeklyLog')
      .mockResolvedValue(pending);
    await waitFor(() =>
      expect(screen.getByTestId('declare-unpublish')).toBeEnabled()
    );
    fireEvent.click(screen.getByTestId('declare-unpublish'));
    fireEvent.click(screen.getByTestId('declare-weekly-log'));
    expect(weekly).not.toHaveBeenCalled();
  });

  it('T-DCL-RACE-2 주간 기록을 바꾸는 중에는 내리기가 잠긴다', async () => {
    await writeAndPublish(pending);
    vi.spyOn(slice3Repository, 'setDeclarationWeeklyLog').mockReturnValue(
      new Promise<Declaration>(() => undefined)
    );
    await waitFor(() =>
      expect(screen.getByTestId('declare-unpublish')).toBeEnabled()
    );
    fireEvent.click(screen.getByTestId('declare-weekly-log'));
    expect(screen.getByTestId('declare-unpublish')).toBeDisabled();
  });

  it.each([
    ['통신 실패', new Error('Network Error'), false],
    [
      '403',
      Object.assign(new Error('403'), {
        isAxiosError: true,
        response: { status: 403 },
      }),
      true,
    ],
  ])(
    'T-DCL-FAIL 공개가 %s 면 14세 잠금 여부가 맞다',
    async (_n, error, locked) => {
      vi.spyOn(slice3Repository, 'createDeclaration').mockResolvedValue(base);
      vi.spyOn(slice3Repository, 'publishDeclaration').mockRejectedValue(error);
      render(
        <DeclarationComposer
          kind="RESOLVE"
          onKindChange={() => undefined}
          onChanged={() => undefined}
        />
      );
      fireEvent.change(screen.getByLabelText('자기선언 한 줄과 본문'), {
        target: { value: '한 줄' },
      });
      const button = screen.getByRole('button', { name: '공개하고 다짐하기' });
      fireEvent.click(button);
      await screen.findAllByText(locked ? /만 14세 미만/ : /공개하지 못했어요/);
      await waitFor(() =>
        locked ? expect(button).toBeDisabled() : expect(button).toBeEnabled()
      );
    }
  );
});

describe('주간 기록 체크 잠금', () => {
  const pending = {
    ...base,
    visibility: 'PUBLIC_ANON',
    approved: false,
  } as Declaration;
  const toggle = () => screen.getByTestId('declare-weekly-log');

  it('T-DCL-WEEK-1 주간 기록 요청이 실패하면 체크와 내리기 잠금이 풀린다', async () => {
    await writeAndPublish(pending);
    const weekly = vi
      .spyOn(slice3Repository, 'setDeclarationWeeklyLog')
      .mockRejectedValue(new Error('Network Error'));
    await waitFor(() => expect(toggle()).toBeEnabled());
    fireEvent.click(toggle());
    expect(toggle()).toBeDisabled();
    await waitFor(() => expect(toggle()).toBeEnabled());
    expect(screen.getByTestId('declare-unpublish')).toBeEnabled();
    expect(weekly).toHaveBeenCalledTimes(1);
  });

  it.each(['나만 보기로 저장', '익명으로 공개하기'])(
    'T-DCL-WEEK-2 %s 요청 중에는 주간 기록 체크가 잠긴다',
    async (pressed) => {
      const create = vi
        .spyOn(slice3Repository, 'createDeclaration')
        .mockResolvedValueOnce(base);
      vi.spyOn(slice3Repository, 'publishDeclaration').mockReturnValue(
        new Promise<Declaration>(() => undefined)
      );
      render(
        <DeclarationComposer
          kind="RESOLVE"
          onKindChange={() => undefined}
          onChanged={() => undefined}
        />
      );
      const write = () =>
        fireEvent.change(screen.getByLabelText('자기선언 한 줄과 본문'), {
          target: { value: '한 줄' },
        });
      write();
      fireEvent.click(screen.getByRole('button', { name: '나만 보기로 저장' }));
      await waitFor(() => expect(toggle()).toBeEnabled());
      create.mockReturnValue(new Promise<Declaration>(() => undefined));
      write();
      fireEvent.click(screen.getByRole('button', { name: pressed }));
      expect(toggle()).toBeDisabled();
    }
  );
});
