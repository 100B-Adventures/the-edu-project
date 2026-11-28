import { api } from '@/shared/api';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { repository } from './point.repository';

vi.mock('@/shared/api', () => ({
  api: {
    private: {
      get: vi.fn(),
    },
  },
}));

const privateApi = api.private as unknown as {
  get: ReturnType<typeof vi.fn>;
};

const successEnvelope = (data: unknown) => ({
  status: 200,
  message: 'success',
  data,
});

describe('S13 포인트 지갑 repository 응답 계약', () => {
  beforeEach(() => vi.clearAllMocks());

  it('S13-POINT-CONTRACT-1 balance가 누락된 200 응답을 오류로 전파한다', async () => {
    privateApi.get.mockResolvedValue(
      successEnvelope({ transactions: [] })
    );

    await expect(repository.getMyWallet()).rejects.toThrow(/balance/i);
  });

  it('S13-POINT-CONTRACT-2 정상 balance 0을 그대로 보존한다', async () => {
    privateApi.get.mockResolvedValue(
      successEnvelope({ balance: 0, transactions: [] })
    );

    await expect(repository.getMyWallet()).resolves.toEqual({
      balance: 0,
      transactions: [],
    });
  });

  it('S13-POINT-CONTRACT-3 정상 양수 balance를 그대로 보존한다', async () => {
    privateApi.get.mockResolvedValue(
      successEnvelope({ balance: 125, transactions: [] })
    );

    await expect(repository.getMyWallet()).resolves.toEqual({
      balance: 125,
      transactions: [],
    });
  });
});
