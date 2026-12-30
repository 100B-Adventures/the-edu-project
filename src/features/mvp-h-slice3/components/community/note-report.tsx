'use client';

import { useState } from 'react';

import { Button } from '@/shared/components/ui/button';
import { isAxiosError } from 'axios';
import { Flag } from 'lucide-react';

import { slice3Repository } from '../../api/slice3.repository';
import { REPORT_REASONS } from '../declaration/declaration-list';

/**
 * 공개 노트의 신고 깃발. 깃발만 눌러서는 접수되지 않고, 사유(PRD AC-59h)를 골라야 한 번 접수된다.
 * 부모 줄이 flex-wrap 이어야 사유 고르기가 아랫줄에 놓인다.
 */
export const NoteReport = ({
  id,
  signedIn,
  onNeedLogin,
}: {
  id: number;
  signedIn: boolean;
  onNeedLogin: () => void;
}) => {
  const [state, setState] = useState<
    'idle' | 'choosing' | 'sending' | 'done' | 'failed' | 'own'
  >('idle');
  const toggle = () => {
    if (!signedIn) return onNeedLogin();
    setState((value) => (value === 'choosing' ? 'idle' : 'choosing'));
  };
  const report = async (reason: string) => {
    setState('sending');
    try {
      await slice3Repository.reportContent('NOTE', id, reason);
      setState('done');
    } catch (caught) {
      setState(
        isAxiosError(caught) && caught.response?.status === 404
          ? 'own'
          : 'failed'
      );
    }
  };
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        onClick={toggle}
        disabled={state === 'sending' || state === 'done'}
        aria-expanded={state === 'choosing'}
        aria-label="신고하기"
        className="text-gray-9 ml-auto min-h-11 min-w-11"
      >
        <Flag
          aria-hidden
          className="size-5"
        />
      </Button>
      {state === 'choosing' && (
        <div
          role="group"
          aria-label="신고 사유"
          data-testid="note-report-reasons"
          className="gap-content-gap flex w-full flex-col"
        >
          <p className="font-caption-heading text-gray-9">
            신고 사유를 고르면 운영팀이 봐요
          </p>
          <div className="gap-inline-gap flex flex-wrap">
            {REPORT_REASONS.map((reason) => (
              <Button
                key={reason.id}
                type="button"
                variant="outlined"
                size="chip"
                className="min-h-11"
                onClick={() => void report(reason.id)}
              >
                {reason.label}
              </Button>
            ))}
            <Button
              type="button"
              variant="ghost"
              size="chip"
              className="min-h-11"
              onClick={() => setState('idle')}
            >
              취소
            </Button>
          </div>
        </div>
      )}
      {(state === 'done' || state === 'failed' || state === 'own') && (
        <p
          role="status"
          className="font-caption-normal text-gray-9 w-full"
        >
          {state === 'done'
            ? '신고를 접수했어요'
            : state === 'own'
              ? '내가 쓴 글이거나 이미 내려간 글은 신고할 수 없어요.'
              : '신고를 접수하지 못했어요. 잠시 뒤 다시 눌러 주세요.'}
        </p>
      )}
    </>
  );
};
