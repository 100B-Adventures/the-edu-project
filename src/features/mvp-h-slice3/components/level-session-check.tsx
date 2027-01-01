import { Button } from '@/shared/components/ui/button';

import { LevelFrame } from './level-step-rail';
import { Slice3Status } from './slice3-layout';

/** 로그인 상태나 이 기기 저장본의 주인을 확인하는 동안. 확인 전에는 저장본의 내용을 그리지 않는다. */
export const LevelSessionCheck = ({
  gate,
}: {
  gate: { state: 'checking' | 'failed' | 'ready'; retry: () => void };
}) => {
  const failed = gate.state === 'failed';
  return (
    <LevelFrame
      step="intro"
      eyebrow="25분 진단"
      title={
        failed
          ? '레벨 테스트를 불러오지 못했어요'
          : '이전 레벨 테스트를 확인하고 있어요'
      }
      description={
        failed
          ? '이 기기에 저장한 내용은 지우지 않았어요.'
          : '같은 기기에서 풀던 답안이 있으면 이어서 보여 드려요.'
      }
    >
      {failed ? (
        <Button
          size="cta"
          onClick={gate.retry}
        >
          다시 불러오기
        </Button>
      ) : (
        <Slice3Status
          title="잠시만 기다려 주세요"
          description="새 테스트를 만들지 않고, 이 기기에서 보던 테스트를 확인해요."
        />
      )}
    </LevelFrame>
  );
};
