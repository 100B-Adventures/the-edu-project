'use client';

import { useEffect } from 'react';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { Button } from '@/shared/components/ui/button';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { tutorialRepository } from '../api/tutorial.repository';
import { TUTORIAL_STEPS, currentTutorialStep } from '../model/steps';

const KEY = ['student', 'tutorial'] as const;

/**
 * 오독공 튜토리얼 안내층(시안 _tut.js tv=b, FDD NB-17). 실제 화면 위에만 뜨고 화면을 덮지 않는다(AC-61d).
 * 시안 결함 방지: ①행동 단계는 서버가 흔적을 보고 넘기므로 저장하면 곧바로 다음 단계가 된다
 * ②안내 상자는 저장·제출 버튼이 있는 아래 가운데가 아니라 위쪽(1023 이하) 또는 왼쪽 아래 구석(1024 이상)에 둔다.
 */
export const TutorialGuide = () => {
  const pathname = usePathname();
  const client = useQueryClient();
  const query = useQuery({
    queryKey: KEY,
    queryFn: tutorialRepository.get,
    staleTime: 15_000,
    retry: false,
  });
  const view = query.data;
  const current =
    view && view.status === 'OPEN' ? currentTutorialStep(view.steps) : null;

  // 화면이 바뀔 때마다 지금 단계의 행동이 서버에 있는지 한 번 묻는다. 있으면 마치고 다음 단계로 간다.
  const stepNo = current?.step;
  const stepKind = current?.kind;
  useEffect(() => {
    if (stepNo === undefined || stepKind !== 'action') return;
    let alive = true;
    void tutorialRepository.complete(stepNo).then((done) => {
      if (done && alive) void client.invalidateQueries({ queryKey: KEY });
    });
    return () => {
      alive = false;
    };
  }, [pathname, stepNo, stepKind, client]);

  if (!view || view.status !== 'OPEN' || !current) return null;

  const refresh = () => client.invalidateQueries({ queryKey: KEY });
  const markRead = async () => {
    await tutorialRepository.complete(current.step);
    await refresh();
  };
  const later = async () => {
    await tutorialRepository.quit();
    await refresh();
  };
  const skip = async () => {
    await tutorialRepository.skip(current.step);
    await refresh();
  };

  return (
    <aside
      role="complementary"
      aria-label="오독공 안내"
      data-testid="tutorial-guide"
      data-step={current.step}
      className="border-line-line1 rounded-card shadow-card gap-inline-gap max-shell:top-odok-topbar-height-mobile max-shell:right-3 max-shell:left-3 shell:bottom-4 shell:left-58 shell:w-80 fixed z-(--z-layer-disclosure) flex flex-col border bg-white p-3"
    >
      <p className="font-caption-heading text-odok-acc-deep flex items-center gap-2">
        <span>
          {current.step}/{TUTORIAL_STEPS.length}
        </span>
        <span
          aria-hidden
          className="flex flex-1 gap-0.5"
        >
          {TUTORIAL_STEPS.map((def) => (
            <i
              key={def.step}
              className={`rounded-pill h-1 flex-1 ${
                def.step <= current.step ? 'bg-odok-acc' : 'bg-gray-2'
              }`}
            />
          ))}
        </span>
        <span>{current.exp > 0 ? `+${current.exp} EXP` : '축하'}</span>
      </p>
      <b className="font-body2-heading text-text-main">{current.title}</b>
      <p className="font-body2-normal text-text-main">{current.text}</p>
      <div className="flex items-center justify-between">
        <Button
          type="button"
          variant="unstyled"
          size="none"
          onClick={() => void later()}
          className="font-caption-heading text-gray-9 min-h-touch-min underline"
        >
          다음에 계속하기
        </Button>
        <span className="gap-inline-gap flex items-center">
          {current.kind === 'action' && (
            <Button
              type="button"
              variant="unstyled"
              size="none"
              onClick={() => void skip()}
              className="font-caption-heading text-gray-9 min-h-touch-min underline"
            >
              건너뛰기
            </Button>
          )}
          {current.kind === 'read' ? (
            <Button
              type="button"
              size="compact"
              onClick={() => void markRead()}
            >
              확인했어요
            </Button>
          ) : (
            <Link
              href={current.href}
              className="bg-odok-acc-deep rounded-button font-label-heading min-h-touch-min inline-flex items-center px-4 text-white"
            >
              {current.cta}
            </Link>
          )}
        </span>
      </div>
    </aside>
  );
};
