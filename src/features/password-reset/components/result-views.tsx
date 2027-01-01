import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { PUBLIC } from '@/shared/constants';
import { Check } from 'lucide-react';

import { Heading } from './parts';

/** 발송이 꺼진 상태(배포 기본값, pub.findpw F7). */
export const PreparingView = () => (
  <>
    <Heading title="비밀번호 찾기">
      비밀번호 찾기는 아직 준비 중이에요. 카카오로 가입했다면 카카오로 로그인해
      주세요
    </Heading>
    <Button
      asChild
      variant="key"
      className="w-full"
    >
      <Link href={PUBLIC.CORE.LOGIN}>로그인으로 가기</Link>
    </Button>
  </>
);

/** 바꾼 뒤. 자동으로 로그인하지 않고 이메일 칸이 열린 로그인 화면으로 보낸다(M122). */
export const DoneView = () => (
  <>
    <div className="text-center">
      <span className="bg-odok-ink rounded-pill mx-auto flex size-18 items-center justify-center text-white">
        <Check
          aria-hidden="true"
          className="size-9"
        />
      </span>
      <div className="mt-5">
        <Heading title="비밀번호를 바꿨어요">
          다른 기기에서는 모두 로그아웃했어요. 새 비밀번호로 로그인해 주세요.
        </Heading>
      </div>
    </div>
    <Button
      asChild
      variant="key"
      className="w-full"
    >
      <Link href={`${PUBLIC.CORE.LOGIN}?email=1`}>로그인하기</Link>
    </Button>
  </>
);
