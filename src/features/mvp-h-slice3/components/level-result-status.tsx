import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { link } from '@/shared/constants/link';

import type { LevelLoadFailure } from '../hooks/use-level-test-flow';
import type { LevelStepKey } from '../model/level-steps';
import { LevelFrame } from './level-step-rail';
import { Slice3Status } from './slice3-layout';

/** 접수 뒤에 못 읽었을 때 결과 자리에 둔다. 문제 화면이나 첫 화면으로 돌려보내지 않는다. */
export const LevelLoadFailed = ({
  step,
  failure,
  busy,
  onRetry,
}: {
  step: LevelStepKey;
  failure: LevelLoadFailure;
  busy: boolean;
  onRetry: () => void;
}) => {
  const result = failure.stage === 'result';
  return (
    <LevelFrame
      step={step}
      eyebrow="레벨 테스트 결과"
      title={
        result
          ? '결과를 불러오지 못했어요'
          : '이전 레벨 테스트를 이어오지 못했어요'
      }
      description={
        result
          ? '답안은 접수됐어요. 다시 풀지 않아도 돼요.'
          : '고른 답과 올린 풀이는 남아 있어요.'
      }
    >
      <div
        role="alert"
        data-testid="level-load-failed"
      >
        <Slice3Status
          title={
            // 횟수가 바뀌어야 다시 실패한 것을 화면 읽기 프로그램이 다시 읽는다.
            failure.count > 1
              ? `${failure.count}번 시도했지만 불러오지 못했어요`
              : '잠시 뒤 다시 시도해 주세요'
          }
          description={
            failure.offline
              ? '인터넷 연결을 확인하고 아래 단추를 눌러 주세요.'
              : '서버에서 가져오지 못했어요. 계속 안 되면 문의해 주세요.'
          }
        />
      </div>
      <div className="gap-content-gap flex flex-wrap">
        <Button
          size="cta"
          isLoading={busy}
          onClick={onRetry}
        >
          다시 시도
        </Button>
        <Button
          asChild
          variant="outlined"
          size="cta"
        >
          <a
            href={link.kakao}
            target="_blank"
            rel="noopener noreferrer"
          >
            카카오톡 문의
          </a>
        </Button>
        <Button
          asChild
          variant="outlined"
          size="cta"
        >
          <Link href="/">처음 화면으로</Link>
        </Button>
      </div>
    </LevelFrame>
  );
};
