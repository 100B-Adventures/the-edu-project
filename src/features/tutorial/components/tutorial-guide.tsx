'use client';

import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';

import { Button } from '@/shared/components/ui/button';
import { isTutorialEnabled } from '@/shared/lib/mvp-h-slice';
import { useQueryClient } from '@tanstack/react-query';
import { Route } from 'lucide-react';

import {
  type TutorialView,
  tutorialRepository,
} from '../api/tutorial.repository';
import { useNextReviewDate } from '../hooks/use-next-review-date';
import { TUTORIAL_KEY, useTutorialView } from '../hooks/use-tutorial';
import { markSelector } from '../model/marks';
import {
  STEP3_TIPS,
  TUTORIAL_STEPS,
  type TutorialStepDef,
  currentTutorialStep,
  hrefFor,
} from '../model/steps';
import { TutorialDone } from './tutorial-done';
import { TutorialMark } from './tutorial-mark';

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
  // 화면 아래에 붙는 행동 막대(1:1 신청 막대 등, data-sticky-action-bar)는 하단 탭 위에 얹혀 있다.
  // 막대 윗면까지의 높이를 통째로 비워야 알약이 막대를 가리지 않는다(L132-1, 스테이징·로컬 실측: 인라인 --tut-bottom 이 CSS 변수를 덮어씀).
  document
    .querySelectorAll<HTMLElement>('[data-sticky-action-bar]')
    .forEach((bar) => {
      const rect = bar.getBoundingClientRect();
      if (rect.height > 0 && rect.top < window.innerHeight && rect.bottom > 0) {
        height = Math.max(height, window.innerHeight - rect.top);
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
  /** 3단계 안의 차례. 누를 곳 표시도 같이 쓰므로 서랍 밖에서 쥔다. */
  tip: number;
  onTip: (next: number) => void;
};

/** 일곱 단계 목록과 지금 단계의 버튼(서랍과 작은 표시의 펼침이 같이 쓴다). */
const StepList = ({
  view,
  current,
  fresh,
  folded,
  onChanged,
  onPause,
  tip,
  onTip: setTip,
}: StepListProps) => {
  const router = useRouter();
  const target = hrefFor(current, view.fixTarget);
  const noFixTarget = current.step === 4 && !view.fixTarget;
  // 3단계는 네 차례(시안 T3a~T3d)로 안내한다. 다음을 누르면 한 차례씩 넘어가고, 단계가 바뀌면 처음으로 돌아간다.
  const tipped = current.step === 3;
  const reviewDate = useNextReviewDate(current.step === 6);
  const text = noFixTarget
    ? '고칠 풀이가 아직 없어요. 3단계에서 문제를 풀어 제출하면 여기서 고칠 수 있어요. 건너뛰어도 돼요.'
    : tipped
      ? `${tip + 1}/${STEP3_TIPS.length} · ${STEP3_TIPS[tip]}`
      : reviewDate
        ? `방금 푼 문제는 잊을 때쯤 다시 나와요. 다음 회독은 ${reviewDate}이에요.`
        : current.text;
  const [readFailed, setReadFailed] = useState(false);
  const markRead = async () => {
    setReadFailed(false);
    const saved = await tutorialRepository.complete(current.step);
    if (!saved) setReadFailed(true);
    onChanged();
    // 시안 _tut.js T6: 6단계 '다음'은 내 성과(perf)로 가서 거기서 7단계 끝 화면이 뜬다.
    if (saved && current.step === 6) {
      router.push(TUTORIAL_STEPS.at(-1)?.href ?? '/learning');
    }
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
        // 시작 안내(시안 start): 1단계 줄만 옅은 바탕으로 짚고, 풀이 글·단추는 펼치지 않는다.
        const marked = def.step === current.step;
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
            className={`rounded-button font-body2-heading max-shell:font-label-heading max-shell:py-1 flex items-start gap-2 px-1.5 py-1.5 ${
              marked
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
                  <span className="font-body2-normal max-shell:font-caption-normal text-gray-9">
                    {text}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-3">
                    {tipped && tip < STEP3_TIPS.length - 1 && (
                      <Button
                        type="button"
                        size="compact"
                        data-testid="tutorial-tip-next"
                        onClick={() => setTip(tip + 1)}
                      >
                        다음
                      </Button>
                    )}
                    {readFailed && (
                      <span
                        role="alert"
                        data-testid="tutorial-read-failed"
                        className="font-caption-normal text-gray-9 w-full"
                      >
                        저장하지 못했어요. 잠시 뒤 같은 버튼을 다시 눌러 주세요.
                      </span>
                    )}
                    {current.kind === 'read' ? (
                      <Button
                        type="button"
                        size="compact"
                        data-testid="tutorial-read-next"
                        onClick={() => void markRead()}
                      >
                        {current.step === 6 ? '다음' : '확인했어요'}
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

/** 편집 화면 길(노트·풀이노트·문제 풀이·백지). 안내 서랍을 처음에 접어 둔다. */
const EDIT_PATH =
  /\/(unit-notes|solution-notes|open-challenge|review\/blank)(\/|$)/;

/**
 * 오독공 튜토리얼 안내층(시안 _tut.js tv=b '첫날 할 일' 서랍, FDD NB-17). 실제 화면 위에만 뜨고 화면을 덮지 않는다(AC-61d).
 * 모양: 일곱 단계를 한 서랍에 나열하고 지금 단계만 펼친다. 시작할 때는 '나중에 / 1단계 시작'(시안 start), 진행 중에는 접을 수 있다.
 * 편집 화면 머리줄의 '첫날 1/7' 작은 표시는 시안에 없어 뺐다(2회차, D-159 ④). 시안처럼 어느 화면에서나 같은 서랍이고,
 * 아래 고정 막대(도구 막대·하단 탭) 높이를 재서 그 위에 앉아 버튼을 가리지 않고, 편집 화면에서는 처음에 머리 한 줄로 접혀 있다.
 * 시안 결함 방지: 행동 단계는 서버가 흔적을 보고 넘기므로 저장하면 곧바로 다음 단계가 된다.
 * NEXT_PUBLIC_MVPH_TUTORIAL=off 면 전체를 끈다.
 */
export const TutorialGuide = () =>
  isTutorialEnabled() ? <TutorialGuideInner /> : null;

const TutorialGuideInner = () => {
  const pathname = usePathname();
  const client = useQueryClient();
  const dockRef = useRef<HTMLElement>(null);
  const [folded, setFolded] = useState<boolean | null>(null);
  const [begun, setBegun] = useState(false);
  const [tip, setTip] = useState(0);
  const query = useTutorialView();
  const view = query.data;
  const current =
    view && view.status === 'OPEN' ? currentTutorialStep(view.steps) : null;

  useEffect(() => setBegun(readBegun()), []);
  useEffect(() => setTip(0), [current?.step]);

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

  // 2단계는 가리킨 첫 칸을 누르는 것으로 다음 단계가 된다(시안 _tut.js T2 → T3a, A199·A221).
  useEffect(() => {
    if (stepNo !== 2) return;
    const selector = markSelector(2, 0)!;
    const onClick = (event: MouseEvent) => {
      const first = document.querySelector(selector);
      if (!first?.contains(event.target as Node)) return;
      void tutorialRepository.complete(2).then((done) => {
        if (done) void client.invalidateQueries({ queryKey: KEY });
      });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [stepNo, client]);

  // 아래 하단 탭 높이를 재서 서랍이 그 위에 앉게 한다.
  const visible = Boolean(current);
  useEffect(() => {
    if (!visible) return;
    const place = () => {
      const dock = dockRef.current;
      if (!dock) return;
      const bars = measureBottomBars();
      const wide = window.innerWidth >= 1024;
      // 편집 화면은 폭과 상관없이 쓰기 도구 막대(저장 단추 포함)가 아래에 떠 있어, 서랍을 그 위로 올려 가리지 않게 한다(3.2.0 D-170, 스테이징 1024 실측).
      const toolBar = EDIT_PATH.test(pathname ?? '')
        ? document.querySelector<HTMLElement>('[data-testid="edit-bottom-bar"]')
        : null;
      const aboveTools = toolBar
        ? Math.ceil(toolBar.getBoundingClientRect().height) + 12
        : EDIT_PATH.test(pathname ?? '')
          ? 76
          : 0;
      const base = (bars > 0 ? bars + 12 : wide ? 20 : 12) + aboveTools;
      dock.style.setProperty('--tut-bottom', `${base}px`);
      // 서랍 높이만큼 쪽 아래를 비워, 어느 화면에서든 끝까지 스크롤하면 버튼이 서랍 위로 올라오게 한다(T-390).
      // 접힌 알약은 1024 이상에서 왼쪽 메뉴의 빈 자리에 앉아 본문·단추를 가리지 않으니 쪽 아래를 비우지 않는다(디자인 QA C5).
      // 1024 미만의 접힌 알약은 머리 줄 아래 문서 흐름에 놓여 떠 있지 않다. 어느 폭에서도 쪽 아래를 비울 것이 없다.
      const parked = dock.dataset.folded === 'true';
      document.body.style.paddingBottom = parked
        ? ''
        : `${Math.ceil(dock.getBoundingClientRect().height + base)}px`;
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
  // 마지막 7단계(내 성과 축하)는 서랍 줄이 아니라 끝 화면이다(시안 _tut.js done(), AC-61j).
  if (current.step === 7) return <TutorialDone view={view} />;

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

  const fresh = view.steps.length === 0 && !begun && pathname === HOME;
  // 접힘: 시작 안내는 펼침, 그 밖에는 사용자가 정한 대로(기본 펼침).
  // 편집 화면(노트 쓰기·상세, 풀이노트, 백지, 문제 풀이)은 종이·도구 막대·오른쪽 버튼이 있어 처음엔 머리 한 줄로 접어 둔다. 펼침은 학생이 누를 때만.
  const editing = EDIT_PATH.test(pathname ?? '');
  // 회장 12-19 지적: 첫날 할 일 시트가 어느 화면에서나 내용을 가린다. 시작 안내(fresh)만 펼쳐 열고,
  // 그 밖에는 사용자가 '모두 보기'를 누를 때까지 한 줄 알약으로 둔다(시안 _tut.js tdock.min · tpill).
  const isFolded = fresh ? false : (folded ?? true);
  const target = hrefFor(current, view.fixTarget);
  // 시작 안내(아직 1단계를 누르기 전)에는 누를 곳 표시가 없다(시안 start()).
  const mark = fresh ? undefined : markSelector(current.step, tip);

  return (
    <aside
      ref={dockRef}
      role="complementary"
      aria-label="튜토리얼 할 일"
      data-testid="tutorial-guide"
      data-step={current.step}
      data-folded={isFolded}
      data-fresh={fresh}
      data-edit={editing}
      // 집중·전체 화면에서는 왼쪽 메뉴가 걷혀 알약이 도구 막대·종이를 덮으므로 숨긴다(시안 두 상태에 없다).
      className={`border-line-line1 shadow-card fixed bottom-(--tut-bottom,12px) z-(--z-layer-disclosure) flex flex-col border bg-white data-[edit=true]:pointer-events-none data-[edit=true]:[&_a]:pointer-events-auto data-[edit=true]:[&_button]:pointer-events-auto [body[data-note-photo-editing]_&]:invisible [html[data-paper-focus]_&]:hidden [html[data-solve-full]_&]:hidden ${
        isFolded
          ? 'rounded-pill shell:right-auto shell:bottom-20 shell:left-3 max-shell:static max-shell:z-auto max-shell:mt-2 max-shell:mr-3 max-shell:self-end w-fit gap-0 px-3 py-0'
          : 'rounded-card gap-inline-gap max-shell:right-3 max-shell:left-3 data-[edit=true]:max-shell:right-auto shell:right-5 shell:w-75 max-h-[45vh] overflow-y-auto p-3'
      }`}
    >
      <p className="font-caption-heading text-odok-acc-deep flex items-center gap-2">
        <Route
          size={16}
          aria-hidden="true"
        />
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
      {mark && <TutorialMark selector={mark} />}
      {!isFolded && (
        <StepList
          view={view}
          current={current}
          fresh={fresh}
          folded={isFolded}
          onChanged={refresh}
          onPause={() => void pause()}
          tip={tip}
          onTip={setTip}
        />
      )}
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
