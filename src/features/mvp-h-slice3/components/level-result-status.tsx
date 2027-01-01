import { useState } from 'react';

import Link from 'next/link';

import { ConfirmDialog } from '@/shared/components/dialog';
import { Button } from '@/shared/components/ui/button';
import { link } from '@/shared/constants/link';
import { Check } from 'lucide-react';

import type { LevelLoadFailure } from '../hooks/use-level-test-flow';
import type { LevelStepKey } from '../model/level-steps';
import type { LevelResult } from '../model/types';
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
      eyebrow={result ? '레벨 테스트 결과' : '레벨 테스트'}
      title={
        result
          ? '결과를 불러오지 못했어요'
          : '이전 레벨 테스트를 이어오지 못했어요'
      }
      description={
        result
          ? '답안은 접수됐어요. 다시 풀지 않아도 돼요.'
          : '이 기기에 저장한 내용은 지우지 않았어요.'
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
              : '결과를 가져오지 못했어요. 계속 안 되면 문의해 주세요.'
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

const SAVED = '쓴 답안은 저장돼 있어요. 다시 풀지 않아도 돼요';

/** 리포트가 아직 없는 결과의 사실대로의 안내: 분석 중 · 분석 실패 · AI 동의 안 함. */
export const LevelResultWaiting = ({
  result,
  stalled,
  onRecheck,
}: {
  result: LevelResult;
  stalled: boolean;
  onRecheck: () => void;
}) => {
  const [title, description] =
    result.aiState === 'PENDING'
      ? stalled
        ? [
            '아직 분석 중이에요',
            '자동 확인을 멈췄어요. 잠시 뒤 다시 확인해 주세요. 다시 풀지 않아도 돼요',
          ]
        : [
            '분석이 끝나면 여기에 결과가 나와요',
            `이 화면을 두면 결과를 다시 확인해요. ${SAVED}`,
          ]
      : result.aiState === 'NOT_REQUESTED'
        ? ['AI 분석에 동의하지 않아 선생님이 직접 봐요', SAVED]
        : result.aiState === 'FAILED'
          ? ['AI 평가를 마치지 못했어요', `선생님이 직접 볼게요. ${SAVED}`]
          : [result.summary, `선생님이 직접 볼게요. ${SAVED}`];
  return (
    <>
      <div
        role="status"
        data-testid="level-result-waiting"
      >
        <Slice3Status
          title={title!}
          description={description}
        />
      </div>
      {result.aiState === 'PENDING' && stalled && (
        <Button
          variant="outlined"
          className="self-start"
          onClick={onRecheck}
        >
          다시 확인
        </Button>
      )}
    </>
  );
};

/** 시안 level.html `ROLE==='paid'` 의 `.empty`: 58일 진행 중인 학생의 첫 화면. 가운데 점선 카드 하나. */
export const LevelRetake = ({
  title,
  confirm,
  onRetake,
}: {
  title: string;
  /** 풀던 답이 있으면 지우기 전에 한 번 묻는다. */
  confirm: boolean;
  onRetake: () => void;
}) => {
  const [asking, setAsking] = useState(false);
  return (
    <div
      data-testid="level-retake"
      className="border-line-line1 rounded-odok-panel text-gray-11 flex flex-col items-center gap-2 border-[1.5px] border-dashed px-6 py-8 text-center"
    >
      <Check
        size={36}
        aria-hidden="true"
        className="text-gray-9"
      />
      <b className="font-headline2-heading">{title}</b>
      <p className="font-body1-normal mb-2">
        레벨 테스트는 다시 받아 지금 위치만 볼 수 있어요
      </p>
      <Button
        size="cta"
        onClick={() => (confirm ? setAsking(true) : onRetake())}
      >
        다시 받기
      </Button>
      <ConfirmDialog
        open={asking}
        dispatch={() => setAsking(false)}
        variant="confirm-cancel"
        title="작성 중인 내용이 사라집니다."
        description="다시 받으시겠습니까?"
        confirmText="다시 받기"
        cancelText="계속 작성"
        emphasis="title-strong"
        confirmButtonTestId="level-retake-confirm"
        onConfirm={() => {
          setAsking(false);
          onRetake();
        }}
      />
    </div>
  );
};
