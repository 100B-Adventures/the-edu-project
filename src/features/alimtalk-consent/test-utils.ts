import { AxiosError, AxiosHeaders } from 'axios';

/** 계약 모양의 실패 응답(`{status, message, code}`). */
export const apiFailure = (status: number, code?: string) => {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('fail', undefined, config, undefined, {
    status,
    statusText: '',
    headers: {},
    config,
    data: { status, message: 'x', code },
  });
};
export const networkFailure = () => new AxiosError('Network Error');
