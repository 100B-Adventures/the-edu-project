'use client';

import { useState } from 'react';

import { useRouter } from 'next/navigation';

import { Button } from '@/shared/components/ui/button';
import { PUBLIC } from '@/shared/constants';

import {
  INVITE_BUTTON_CLASS,
  InviteColumn,
  InviteTitle,
} from './invite-layout';

/**
 * 선생님 마이페이지의 `코드 복사`로 받은 코드를 학생이 직접 넣는 자리.
 * 링크 없이 코드만 받은 학생에게 들어올 경로가 없으면 그 복사 버튼이 죽은 버튼이 된다.
 */
export const InviteCodeForm = () => {
  const router = useRouter();
  const [typedCode, setTypedCode] = useState('');

  return (
    <InviteColumn>
      <form
        className="grid grid-cols-1 gap-2"
        data-testid="invite-code-form"
        onSubmit={(event) => {
          event.preventDefault();
          const code = typedCode.trim();
          if (!code) return;
          router.push(PUBLIC.CORE.INVITE.OPEN(code));
        }}
      >
        <div className="mb-4 text-center">
          <InviteTitle>초대 코드 넣기</InviteTitle>
          <p className="font-body2-normal text-gray-11 mt-2 text-balance">
            선생님께 받은 초대 코드를 붙여넣으면 수업으로 들어갑니다.
          </p>
        </div>
        <input
          value={typedCode}
          onChange={(event) => setTypedCode(event.target.value)}
          aria-label="초대 코드"
          placeholder="초대 코드"
          data-clarity-mask="True"
          className="border-gray-4 focus-ring rounded-button h-13 w-full border bg-white px-4 text-base font-semibold"
        />
        <Button
          type="submit"
          variant="key"
          size="none"
          className={INVITE_BUTTON_CLASS}
          disabled={typedCode.trim().length === 0}
        >
          들어가기
        </Button>
      </form>
    </InviteColumn>
  );
};
