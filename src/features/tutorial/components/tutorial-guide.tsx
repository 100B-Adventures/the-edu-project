'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { Button } from '@/shared/components/ui/button';
import { isTutorialEnabled } from '@/shared/lib/mvp-h-slice';
import { useQueryClient } from '@tanstack/react-query';

import {
  type TutorialView,
  tutorialRepository,
} from '../api/tutorial.repository';
import { TUTORIAL_KEY, useTutorialView } from '../hooks/use-tutorial';
import { useEditSlot } from '../model/edit-slot';
import {
  TUTORIAL_STEPS,
  type TutorialStepDef,
  currentTutorialStep,
  hrefFor,
} from '../model/steps';

const KEY = TUTORIAL_KEY;
const BEGUN_KEY = 'odok-tutorial-begun';
const HOME = '/dashboard/student';

const readBegun = () => {
  try {
    return window.sessionStorage.getItem(BEGUN_KEY) === '1';
  } catch {
    return false;
  }
};
const writeBegun = () => {
  try {
    window.sessionStorage.setItem(BEGUN_KEY, '1');
  } catch {
    // 저장소를 못 써도 안내는 그대로 쓴다.
  }
};

/** 아래에 붙은 고정 막대(휴대폰 하단 탭)가 차지하는 높이. 안내 상자는 그 위에 둔다. */
const measureBottomBars = () => {
  let height = 0;
  document
    .querySelectorAll<HTMLElement>('nav[data-shell-chrome]')
    .forEach((bar) => {
      const rect = bar.getBoundingClientRect();
      if (rect.height > 0 && rect.bottom >= window.innerHeight - 2) {
        height = Math.max(height, rect.height);
      }
    });
  return height;
};

type StepListProps = {
  view: TutorialView;
  current: TutorialStepDef;
  /** 시작 안내(내 학습 첫 진입): 일곱 단계를 모두 펼쳐 보이고 지금 단계를 강조하지 않는다. */
  fresh: boolean;
  /** 접힌 목록: 지금 단계만 보인다. */
  folded: boolean;
  onChanged: () => void;
  onPause: () => void;
};

/** 일곱 단계 목록과 지금 단계의 버튼(서랍과 작은 표시의 펼침이 같이 쓴다). */
const StepList = ({
  view,
  current,
  fresh,
  folded,
  onChanged,
  onPause,
}: StepListProps) => {
  const target = hrefFor(current, view.fixTarget);
  const noFixTarget = current.step === 4 && !view.fixTarget;
  const text = noFixTarget
    ? '고칠 풀이가 아직 없어요. 3단계에서 문제를 풀어 제출하면 여기서 고칠 수 있어요. 건너뛰어도 돼요.'
    : current.text;
  const markRead = async () => {
    await tutorialRepository.complete(current.step);
    onChanged();
  };
  const skip = async () => {
    await tutorialRepository.skip(current.step);
    onChanged();
  };

  return (
    <ol className="flex flex-col gap-0.5">
      {TUTORIAL_STEPS.map((def) => {
        const settled = view.steps.find((item) => item.step === def.step);
        const isCurrent = def.step === current.step && !fresh;
        if (folded && !isCurrent) return null;
        return (
          <li
            key={def.step}
            data-state={
              settled?.state === 'DONE'
                ? 'done'
                : settled
                  ? 'skipped'
                  : isCurrent
                    ? 'current'
                    : 'todo'
            }
            data-current={isCurrent || undefined}
            className={`rounded-button font-body2-heading flex items-start gap-2 px-1.5 py-1.5 ${
              isCurrent
                ? 'bg-orange-1 text-text-main'
                : settled?.state === 'SKIPPED'
                  ? 'text-gray-6 line-through'
                  : 'text-gray-9'
            }`}
          >
            <i
              aria-hidden
              className={`font-caption-heading mt-0.5 grid size-5 flex-none place-items-center rounded-full border not-italic ${
                settled?.state === 'DONE'
                  ? 'bg-system-success border-system-success text-white'
                  : 'border-gray-4 bg-white'
              }`}
            >
              {settled?.state === 'DONE' ? '✓' : def.step}
            </i>
            <span className="flex flex-col gap-1.5">
              <b>
                {def.exp > 0 ? `${def.title} · +${def.exp} EXP` : def.title}
              </b>
              {isCurrent && (
                <>
                  <span className="font-body2-normal text-gray-9">{text}</span>
                  <span className="flex flex-wrap items-center gap-x-3">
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
                        href={target}
                        className="bg-odok-acc-deep rounded-button font-label-heading min-h-touch-min inline-flex items-center px-4 text-white"
                      >
                        {noFixTarget ? 'N회독 열기' : current.cta}
                      </Link>
                    )}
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
                    <Button
                      type="button"
                      variant="unstyled"
                      size="none"
                      onClick={onPause}
                      className="font-caption-heading text-gray-9 min-h-touch-min underline"
                    >
                      다음에 계속하기
                    </Button>
                  </span>
                </>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
};

/**
 * 편집 화면(노트 쓰기·상세, 풀이, 백지) 머리줄 안의 작은 표시.
 * 처음에는 접힌 표시 하나뿐이고, 학생이 눌렀을 때만 목록이 펼쳐진다(자동으로 펼치지 않는다).
 * 표시는 머리줄의 한 칸이라 필기 영역·도구·저장·제출 버튼과 겹치지 않는다.
 */
const EditChip = ({
  view,
  current,
  onChanged,
  onPause,
}: Omit<StepListProps, 'fresh' | 'folded'>) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="outlined"
        size="compact"
        aria-expanded={open}
        aria-label={`첫날 할 일 ${current.step}/${TUTORIAL_STEPS.length}`}
        data-testid="tutorial-chip"
        data-step={current.step}
        onClick={() => setOpen((value) => !value)}
        className="rounded-pill font-caption-heading text-odok-acc-deep"
      >
        첫날 {current.step}/{TUTORIAL_STEPS.length}
      </Button>
      {open && (
        <aside
          role="complementary"
          aria-label="튜토리얼 할 일"
          data-testid="tutorial-guide"
          data-step={current.step}
          data-folded="false"
          className="border-line-line1 rounded-card shadow-card gap-inline-gap max-shell:right-3 max-shell:left-3 shell:right-5 shell:w-75 fixed top-16 z-(--z-layer-dialog) flex flex-col border bg-white p-3"
        >
          <p className="font-caption-heading text-odok-acc-deep flex items-center gap-2">
            <span>첫날 할 일</span>
            <span className="text-gray-9 ml-auto">
              {current.step}/{TUTORIAL_STEPS.length}
            </span>
            <Button
              type="button"
              variant="unstyled"
              size="none"
              onClick={() => setOpen(false)}
              className="font-caption-heading text-odok-acc-deep min-h-touch-min"
            >
              접기
            </Button>
          </p>
          <StepList
            view={view}
            current={current}
            fresh={false}
            folded={false}
            onChanged={onChanged}
            onPause={onPause}
          />
        </aside>
      )}
    </>
  );
};

/**
 * 오독공 튜토리얼 안내층(시안 _tut.js tv=b '첫날 할 일' 서랍, FDD NB-17). 실제 화면 위에만 뜨고 화면을 덮지 않는다(AC-61d).
 * 모양: 일곱 단계를 한 서랍에 나열하고 지금 단계만 펼친다. 시작할 때는 '나중에 / 1단계 시작'(시안 start), 진행 중에는 접을 수 있다.
 * 규칙(회장 12-11 QA): 노트 쓰기·상세, 풀이, 백지 화면(편집 셸)에서는 서랍을 띄우지 않는다. 머리줄 안의 접힌 작은 표시 하나만 두고,
 * 펼침은 학생이 눌렀을 때만이다. 그 밖의 화면에서는 아래 고정 막대 위에 서랍을 놓아 버튼을 가리지 않는다.
 * 시안 결함 방지: 행동 단계는 서버가 흔적을 보고 넘기므로 저장하면 곧바로 다음 단계가 된다.
 * NEXT_PUBLIC_MVPH_TUTORIAL=off 면 전체를 끈다.
 */
export const TutorialGuide = () =>
  isTutorialEnabled() ? <TutorialGuideInner /> : null;

const TutorialGuideInner = () => {
  const pathname = usePathname();
  const client = useQueryClient();
  const dockRef = useRef<HTMLElement>(null);
  const editSlot = useEditSlot();
  const [folded, setFolded] = useState<boolean | null>(null);
  const [begun, setBegun] = useState(false);
  // 좁은 화면(휴대폰·작은 태블릿)에서는 접힌 채 시작한다. 펼친 서랍이 화면 아래 절반을 덮어 버튼을 못 누르던 것(T-390).
  const [narrow, setNarrow] = useState(false);
  const query = useTutorialView();
  const view = query.data;
  const current =
    view && view.status === 'OPEN' ? currentTutorialStep(view.steps) : null;

  useEffect(() => setBegun(readBegun()), []);
  useEffect(() => {
    const update = () => setNarrow(window.innerWidth < 1024);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  // 화면이 바뀔 때마다 서버에 지금 단계를 마칠 수 있는지 다시 묻는다(조회). 마칠 수 있다고 할 때만 완료 요청을 보낸다(422 없음).
  useEffect(() => {
    void client.invalidateQueries({ queryKey: KEY });
  }, [pathname, client]);
  const stepNo = current?.step;
  const stepKind = current?.kind;
  const isReady =
    stepNo !== undefined && Boolean(view?.ready?.includes(stepNo));
  useEffect(() => {
    if (stepNo === undefined || stepKind !== 'action' || !isReady) return;
    let alive = true;
    void tutorialRepository.complete(stepNo).then((done) => {
      if (done && alive) void client.invalidateQueries({ queryKey: KEY });
    });
    return () => {
      alive = false;
    };
  }, [stepNo, stepKind, isReady, client]);

  // 아래 하단 탭 높이를 재서 서랍이 그 위에 앉게 한다.
  const visible = Boolean(current) && editSlot === null;
  useEffect(() => {
    if (!visible) return;
    const place = () => {
      const dock = dockRef.current;
      if (!dock) return;
      const bars = measureBottomBars();
      const wide = window.innerWidth >= 1024;
      const base = bars > 0 ? bars + 12 : wide ? 20 : 12;
      dock.style.setProperty('--tut-bottom', `${base}px`);
      // 서랍 높이만큼 쪽 아래를 비워, 어느 화면에서든 끝까지 스크롤하면 버튼이 서랍 위로 올라오게 한다(T-390).
      document.body.style.paddingBottom = `${Math.ceil(dock.getBoundingClientRect().height + base)}px`;
    };
    place();
    const timer = window.setInterval(place, 400);
    window.addEventListener('resize', place);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('resize', place);
      document.body.style.paddingBottom = '';
    };
  }, [visible, pathname]);

  if (!view || view.status !== 'OPEN' || !current) return null;

  // '다음에 계속하기'는 서버에 접어 두기를 알리고, 응답을 기다리지 않고 바로 화면에서 걷는다.
  const pause = async () => {
    client.setQueryData<TutorialView>(KEY, (old) =>
      old ? { ...old, status: 'PAUSED' } : old
    );
    try {
      await tutorialRepository.pause();
    } finally {
      await client.invalidateQueries({ queryKey: KEY });
    }
  };
  const refresh = () => void client.invalidateQueries({ queryKey: KEY });

  if (editSlot) {
    return createPortal(
      <EditChip
        view={view}
        current={current}
        onChanged={refresh}
        onPause={() => void pause()}
      />,
      editSlot
    );
  }

  const fresh = view.steps.length === 0 && !begun && pathname === HOME;
  // 접힘: 시작 안내는 펼침, 그 밖에는 사용자가 정한 대로(기본 펼침).
  const isFolded = fresh ? false : (folded ?? narrow);
  const target = hrefFor(current, view.fixTarget);

  return (
    <aside
      ref={dockRef}
      role="complementary"
      aria-label="튜토리얼 할 일"
      data-testid="tutorial-guide"
      data-step={current.step}
      data-folded={isFolded}
      data-fresh={fresh}
      className="border-line-line1 rounded-card shadow-card gap-inline-gap max-shell:right-3 max-shell:left-3 shell:right-5 shell:w-75 fixed bottom-(--tut-bottom,12px) z-(--z-layer-disclosure) flex max-h-[45vh] flex-col overflow-y-auto border bg-white p-3"
    >
      <p className="font-caption-heading text-odok-acc-deep flex items-center gap-2">
        <span>첫날 할 일</span>
        <span className="text-gray-9 ml-auto">
          {fresh ? 0 : current.step}/{TUTORIAL_STEPS.length}
        </span>
        {!fresh && (
          <Button
            type="button"
            variant="unstyled"
            size="none"
            aria-expanded={!isFolded}
            onClick={() => setFolded(!isFolded)}
            className="font-caption-heading text-odok-acc-deep min-h-touch-min"
          >
            {isFolded ? '모두 보기' : '접기'}
          </Button>
        )}
      </p>
      {fresh && (
        <p
          data-testid="tutorial-fresh-note"
          className="font-caption-normal text-gray-9"
        >
          여기서 쓴 노트와 풀이는 내 기록으로 남아요
        </p>
      )}
      <StepList
        view={view}
        current={current}
        fresh={fresh}
        folded={isFolded}
        onChanged={refresh}
        onPause={() => void pause()}
      />
      {fresh && (
        <div className="flex items-center justify-between">
          <Button
            type="button"
            variant="unstyled"
            size="none"
            onClick={() => void pause()}
            className="font-label-heading text-gray-9 min-h-touch-min underline"
          >
            나중에
          </Button>
          <Link
            href={target}
            onClick={() => {
              writeBegun();
              setBegun(true);
            }}
            className="bg-odok-acc-deep rounded-button font-label-heading min-h-touch-min inline-flex items-center px-4 text-white"
          >
            1단계 시작
          </Link>
        </div>
      )}
    </aside>
  );
};
