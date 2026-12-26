import { Button } from '@/shared/components/ui/button';

import type { LevelStepKey } from '../model/level-steps';
import { LevelFrame } from './level-step-rail';
import { Slice3Status } from './slice3-layout';

/** 접수는 끝났는데 결과를 못 읽었을 때 결과 자리에 둔다. 문제 화면으로 돌려보내지 않는다. */
export const LevelResultUnread = ({
  step,
  busy,
  onRetry,
}: {
  step: LevelStepKey;
  busy: boolean;
  onRetry: () => void;
}) => (
  <LevelFrame
    step={step}
    eyebrow="레벨 테스트 결과"
    title="결과를 불러오지 못했어요"
    description="답안은 접수됐어요. 다시 풀지 않아도 돼요."
  >
    <div
      role="alert"
      data-testid="level-result-unread"
    >
      <Slice3Status
        title="잠시 뒤 다시 시도해 주세요"
        description="인터넷 연결을 확인하고 아래 단추를 눌러 주세요."
      />
    </div>
    <Button
      size="cta"
      className="self-start"
      isLoading={busy}
      onClick={onRetry}
    >
      다시 시도
    </Button>
  </LevelFrame>
);
