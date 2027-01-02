'use client';

import { useState } from 'react';

import Link from 'next/link';

import { ConfirmDialog } from '@/shared/components/dialog';
import { Button } from '@/shared/components/ui/button';

import { readLevelOwner } from '../model/level-device';
import { LevelFrame } from './level-step-rail';
import { Slice3Status } from './slice3-layout';

type Gate = {
  state: 'checking' | 'failed' | 'foreign' | 'ready';
  saved: boolean;
  retry: () => void;
  /** 학생이 아닌 계정이 남은 기록을 지우고 새로 볼 수 있을 때만 있다. */
  startNew?: () => void;
};

const copyOf = ({ state, saved }: Gate) => {
  if (state === 'foreign') {
    return {
      title: '이 기기에 남은 레벨 테스트가 있어요',
      // 주인 모를 옛 저장본은 로그아웃하고 비회원으로 열면 지워진다(enforceLevelOwner).
      description:
        readLevelOwner() === undefined
          ? '학생 계정으로 로그인하면 이어서 볼 수 있어요.'
          : '로그아웃하거나 학생 계정으로 로그인하면 이어서 볼 수 있어요.',
    };
  }
  if (state === 'failed') {
    return {
      title: '레벨 테스트를 불러오지 못했어요',
      description: saved
        ? '이 기기에 저장한 내용은 지우지 않았어요.'
        : '잠시 뒤 다시 불러와 주세요.',
    };
  }
  return {
    title: '이전 레벨 테스트를 확인하고 있어요',
    description: '같은 기기에서 풀던 답안이 있으면 이어서 보여 드려요.',
  };
};

/** 로그인 상태나 이 기기 저장본의 주인을 확인하는 동안. 확인 전에는 저장본의 내용을 그리지 않는다. */
export const LevelSessionCheck = ({ gate }: { gate: Gate }) => {
  const [asking, setAsking] = useState(false);
  return (
    <LevelFrame
      step="intro"
      eyebrow="25분 진단"
      {...copyOf(gate)}
    >
      {gate.state === 'checking' ? (
        <Slice3Status
          title="잠시만 기다려 주세요"
          description="새 테스트를 만들지 않고, 이 기기에서 보던 테스트를 확인해요."
        />
      ) : (
        <div className="gap-content-gap flex flex-wrap">
          {gate.state === 'failed' && (
            <Button
              size="cta"
              onClick={gate.retry}
            >
              다시 불러오기
            </Button>
          )}
          {gate.state === 'foreign' && gate.startNew && (
            <Button
              size="cta"
              onClick={() => setAsking(true)}
            >
              새로 시작하기
            </Button>
          )}
          <Button
            asChild
            variant="outlined"
            size="cta"
          >
            <Link href="/">처음 화면으로</Link>
          </Button>
        </div>
      )}
      <ConfirmDialog
        open={asking}
        dispatch={() => setAsking(false)}
        variant="confirm-cancel"
        title="남은 레벨 테스트 기록이 사라집니다."
        description="새로 시작하시겠습니까?"
        confirmText="새로 시작하기"
        cancelText="취소"
        emphasis="title-strong"
        confirmButtonTestId="level-foreign-confirm"
        onConfirm={() => {
          setAsking(false);
          gate.startNew?.();
        }}
      />
    </LevelFrame>
  );
};
