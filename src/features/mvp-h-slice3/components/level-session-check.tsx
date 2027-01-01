import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';

import { LevelFrame } from './level-step-rail';
import { Slice3Status } from './slice3-layout';

type Gate = {
  state: 'checking' | 'failed' | 'foreign' | 'ready';
  saved: boolean;
  retry: () => void;
};

const copyOf = ({ state, saved }: Gate) => {
  if (state === 'foreign') {
    return {
      title: '학생 계정에서 이어 볼 수 있어요',
      description:
        '이 기기에 학생이 보던 레벨 테스트가 있어요. 지우지 않았으니 학생 계정으로 로그인해 주세요.',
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
export const LevelSessionCheck = ({ gate }: { gate: Gate }) => (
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
        <Button
          asChild
          variant="outlined"
          size="cta"
        >
          <Link href="/">처음 화면으로</Link>
        </Button>
      </div>
    )}
  </LevelFrame>
);
