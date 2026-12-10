'use client';

import { useContext, useEffect, useState } from 'react';

import Link from 'next/link';

import { SessionProviderContext } from '@/providers/session/session-context';
import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { Input } from '@/shared/components/ui/input';
import { Select } from '@/shared/components/ui/select';
import { Textarea } from '@/shared/components/ui/textarea';
import { PUBLIC } from '@/shared/constants';

import { useLevelTestFlow } from '../hooks/use-level-test-flow';
import { checkoutHref, useSalesOffers } from '../hooks/use-sales-offers';
import {
  levelPagerLabel,
  levelPagerNext,
  levelPagerPrev,
  levelSaveHref,
} from '../model/level-pager';
import { deriveLevelStep } from '../model/level-steps';
import type { LevelAnswerDraft } from '../model/types';
import {
  LEVEL_GOAL_CHIPS,
  LEVEL_GRADE_CHIPS,
  LEVEL_SCORE_CHIPS,
  LEVEL_WORRY_CHIPS,
  LevelChips,
} from './level-chips';
import { LevelIntro, LevelIntroHeading } from './level-intro';
import { LevelProblemCard } from './level-problem-card';
import { LevelResultHeading, LevelResultReport } from './level-result-report';
import { LevelFrame } from './level-step-rail';
import { PastLevelTests } from './past-level-tests';
import { Slice3Status } from './slice3-layout';

const EMPTY_DRAFT: LevelAnswerDraft = {
  selectedAnswer: '',
  elapsedSeconds: 0,
  handwritingMediaId: null,
};

export const LevelTestPage = () => {
  const flow = useLevelTestFlow();
  const [declaration, setDeclaration] = useState('');
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [readiness, setReadiness] = useState([false, false, false]);
  const [probIdx, setProbIdx] = useState(0);
  const guest = useContext(SessionProviderContext)?.status !== 'authenticated';
  const [phase, setPhase] = useState<
    'readiness' | 'profile' | 'answers' | 'declaration'
  >('readiness');
  const [schoolLevel, setSchoolLevel] = useState('');
  const [currentGrade, setCurrentGrade] = useState('');
  const [goal, setGoal] = useState('');
  const [worry, setWorry] = useState('');
  const [recentGrade, setRecentGrade] = useState('');
  const [shared, setShared] = useState(false);
  const [applying, setApplying] = useState(false);
  const offers = useSalesOffers();

  useEffect(() => {
    if (flow.session) setPhase('answers');
  }, [flow.session]);

  useEffect(() => {
    if (!flow.profile) return;
    setSchoolLevel(flow.profile.schoolLevel);
    setCurrentGrade(flow.profile.currentGrade);
    setGoal(flow.profile.goal);
    setWorry(flow.profile.worry);
    setRecentGrade(flow.profile.recentGrade ?? '');
  }, [flow.profile]);

  const shareResult = async () => {
    const text =
      '오독공 58일 레벨 테스트를 마쳤어요. 결과는 선생님 확인 뒤 확정돼요.';
    try {
      if (navigator.share) {
        await navigator.share({
          title: '오독공 레벨 테스트',
          text,
          url: window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(`${text} ${window.location.href}`);
      }
      setShared(true);
    } catch {
      setShared(false);
    }
  };

  const answeredAll =
    flow.problems.length === 3 &&
    flow.problems.every(
      (problem) =>
        (flow.drafts[problem.problemSetId]?.selectedAnswer ?? '') !== ''
    );
  const uploadedCount = flow.problems.filter(
    (problem) =>
      (flow.drafts[problem.problemSetId]?.handwritingMediaId ?? null) !== null
  ).length;
  const step = deriveLevelStep({
    loading: flow.loadingResume,
    expired: flow.expired,
    phase,
    answeredAll,
    submitting: flow.busy && flow.problems.length === 3,
    resultStatus: flow.result ? flow.result.status : null,
    shared,
    applying,
  });

  const start = () =>
    flow.start({
      privacyConsent,
      aiConsent,
      schoolLevel,
      currentGrade,
      goal,
      worry,
      ...(recentGrade ? { recentGrade } : {}),
    });

  if (flow.loadingResume) {
    return (
      <LevelFrame
        step={step}
        eyebrow="25분 진단"
        title="이전 레벨 테스트를 확인하고 있어요"
        description="같은 기기에서 풀던 답안이 있으면 이어서 보여 드려요."
      >
        <Slice3Status
          title="잠시만 기다려 주세요"
          description="새 테스트를 만들지 않고 기존 게스트 세션을 확인합니다."
        />
      </LevelFrame>
    );
  }

  if (flow.expired) {
    return (
      <LevelFrame
        step={step}
        eyebrow="레벨 테스트"
        title="이전 테스트를 이어갈 수 없어요"
        description="만료되었거나 이 기기의 게스트 세션과 맞지 않는 테스트예요."
      >
        <Slice3Status
          title="새 테스트로 다시 시작해 주세요"
          description="이전 답안은 서버에 보내지지 않으며, 새 테스트에는 섞이지 않아요."
        />
        <Button
          size="cta"
          onClick={() => {
            flow.restart();
            setPhase('readiness');
          }}
        >
          새 레벨 테스트 시작
        </Button>
      </LevelFrame>
    );
  }

  if (flow.result && applying) {
    const program = offers.data?.program ?? null;
    return (
      <LevelFrame
        step={step}
        eyebrow="신청·결제"
        title="함께 58일 가 봐요"
        description="결과를 확인했다면 58일 프로그램을 시작할 수 있어요."
      >
        <Card data-testid="level-apply-box">
          <Card.Header>
            <div>
              <Card.Title>58일 프로그램</Card.Title>
              <Card.Description>
                {program ? `${program.price.toLocaleString('ko-KR')}원 · ` : ''}
                한 번 결제 · 결제는 다음 화면에서 한 번 더 확인해요
              </Card.Description>
            </div>
          </Card.Header>
          <Card.Footer className="gap-content-gap flex flex-wrap">
            <Button
              asChild
              size="cta"
            >
              <Link href={program ? checkoutHref(program) : '/courses'}>
                결제하고 시작하기
              </Link>
            </Button>
            <Button
              variant="outlined"
              size="cta"
              onClick={() => setApplying(false)}
            >
              결과로
            </Button>
          </Card.Footer>
        </Card>
        <p className="font-caption-normal text-gray-9">
          생각이 바뀌면 결제하지 않아도 돼요.
        </p>
      </LevelFrame>
    );
  }

  if (flow.result) {
    const waiting =
      flow.result.status === 'WAITING_TEACHER' ||
      flow.result.status === 'FAILED';
    const resultReport =
      !waiting && flow.result.status === 'DONE' ? flow.result.report : null;
    const hasHandwriting = Object.values(flow.drafts).some(
      (draft) => draft.handwritingMediaId !== null
    );
    return (
      <LevelFrame
        step={step}
        eyebrow={
          resultReport ? 'AI 평가 결과 · 오독공 58일' : '레벨 테스트 결과'
        }
        title={
          waiting ? '선생님이 직접 보고 알려 드려요' : '진단 결과가 준비됐어요'
        }
        description={resultReport?.styleComment ?? flow.result.disclaimer}
        heading={
          resultReport ? (
            <LevelResultHeading
              expectedGrade={resultReport.expectedGrade}
              targetGrade={resultReport.targetGrade}
            />
          ) : undefined
        }
      >
        {waiting ? (
          <Slice3Status
            title={flow.result.summary}
            description="AI 평가가 늦어져서 선생님이 먼저 볼게요. 쓴 답안은 저장돼 있어요. 다시 풀지 않아도 돼요"
          />
        ) : null}
        {resultReport ? (
          <LevelResultReport
            report={resultReport}
            hasHandwriting={hasHandwriting}
            summary={flow.result.summary}
          />
        ) : !waiting && flow.result.status === 'DONE' ? (
          <Slice3Status
            title="상세 결과를 불러오지 못했어요"
            description="요약은 저장됐지만 점수와 문항별 평가는 지금 표시할 수 없어요. 선생님 확인을 기다려 주세요."
          />
        ) : null}
        <div className="gap-content-gap flex flex-wrap">
          <Button
            onClick={shareResult}
            variant="outlined"
          >
            {shared ? '공유 링크를 준비했어요' : '부모님께 결과 공유'}
          </Button>
          <Button onClick={() => setApplying(true)}>58일 프로그램 신청</Button>
        </div>
        {guest && flow.session && (
          <div
            data-testid="level-guest-save"
            className="gap-content-gap flex flex-wrap"
          >
            <Button
              asChild
              variant="outlined"
            >
              <Link
                href={levelSaveHref(PUBLIC.CORE.SIGNUP, flow.session.testId)}
              >
                가입하고 결과 저장
              </Link>
            </Button>
            <Button
              asChild
              variant="outlined"
            >
              <Link
                href={levelSaveHref(PUBLIC.CORE.LOGIN, flow.session.testId)}
              >
                로그인하고 결과 저장
              </Link>
            </Button>
          </div>
        )}
      </LevelFrame>
    );
  }

  // FDD LV1: 제출 전에는 레일에서 지나온 단계(첫 화면·정보 입력·문제)로 돌아갈 수 있다. 제출 뒤에는 막는다.
  const goStep = flow.result
    ? undefined
    : (key: string) => {
        if (key === 'intro') setPhase('readiness');
        else if (key === 'form') setPhase('profile');
        else if (key === 'probs') setPhase('answers');
      };

  return (
    <LevelFrame
      step={step}
      onStep={goStep}
      eyebrow={
        phase === 'readiness'
          ? '오독공 58일'
          : phase === 'answers'
            ? `2 / 3 · ${schoolLevel || '학년 입력'} · 목표 ${goal || '입력'} 맞춤`
            : phase === 'declaration'
              ? '3 / 3 · 선택'
              : '1 / 3'
      }
      title={
        phase === 'readiness'
          ? '오독공은 아무나 받지 않아요'
          : phase === 'declaration'
            ? '실전편까지 쓰면 더 정밀하게 봐요'
            : '어디서 막히는지부터 찾아볼게요'
      }
      description={
        phase === 'readiness'
          ? '58일 동안 끝까지 해낼 수 있는지 먼저 확인해요.'
          : phase === 'declaration'
            ? '문제 풀이에 공부 의지 선언을 더하면 목표와 실행 계획까지 함께 확인해요.'
            : '정답 개수로 줄 세우지 않고, 풀이에서 다음 학습 실마리를 찾습니다.'
      }
      heading={phase === 'readiness' ? <LevelIntroHeading /> : undefined}
    >
      {phase === 'readiness' ? (
        <>
          <LevelIntro
            readiness={readiness}
            onToggle={(index, value) =>
              setReadiness((current) =>
                current.map((item, itemIndex) =>
                  itemIndex === index ? value : item
                )
              )
            }
            privacyConsent={privacyConsent}
            onPrivacyConsent={setPrivacyConsent}
            aiConsent={aiConsent}
            onAiConsent={setAiConsent}
            onStart={() => setPhase('profile')}
          />
          <PastLevelTests onOpen={(id) => void flow.openPastResult(id)} />
        </>
      ) : phase === 'profile' ? (
        <Card>
          <Card.Header>
            <div>
              <Card.Title>지금 상태를 알려 주세요</Card.Title>
              <Card.Description>
                학년과 목표는 문제를 고르는 데만 쓰고, 결과는 선생님 확인 뒤
                확정합니다.
              </Card.Description>
            </div>
          </Card.Header>
          <Card.Content className="gap-content-gap flex flex-col">
            <LevelChips
              label="학년"
              options={LEVEL_GRADE_CHIPS}
              value={schoolLevel}
              onPick={setSchoolLevel}
            />
            <Input
              aria-label="학년"
              value={schoolLevel}
              onChange={(event) => setSchoolLevel(event.target.value)}
              maxLength={30}
              placeholder="예: 고2"
            />
            <LevelChips
              label="현재 성적"
              options={LEVEL_SCORE_CHIPS}
              value={currentGrade}
              onPick={setCurrentGrade}
            />
            <Input
              aria-label="현재 성적"
              value={currentGrade}
              onChange={(event) => setCurrentGrade(event.target.value)}
              maxLength={30}
              placeholder="예: 3등급"
            />
            <Select
              value={recentGrade}
              onValueChange={setRecentGrade}
            >
              <Select.Trigger
                aria-label="최근 수학 성적 등급"
                placeholder="최근 수학 성적(안 적어도 돼요)"
              />
              <Select.Content>
                {['1', '2', '3', '4', '5', '6'].map((grade) => (
                  <Select.Option
                    key={grade}
                    value={grade}
                  >
                    {grade === '6' ? '6등급 이하' : `${grade}등급`}
                  </Select.Option>
                ))}
              </Select.Content>
            </Select>
            <LevelChips
              label="목표"
              options={LEVEL_GOAL_CHIPS}
              value={goal}
              onPick={setGoal}
            />
            <Input
              aria-label="목표"
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
              maxLength={200}
              placeholder="58일 뒤 바꾸고 싶은 것"
            />
            <LevelChips
              label="공부 고민"
              options={LEVEL_WORRY_CHIPS}
              value={worry}
              onPick={setWorry}
            />
            <Textarea
              aria-label="공부 고민"
              rows={4}
              value={worry}
              onChange={(event) => setWorry(event.target.value)}
              maxLength={500}
              placeholder="풀이는 했는데 어디서 막히는지 적어 주세요."
            />
            <Button
              onClick={() =>
                flow.session ? setPhase('answers') : void start()
              }
              isLoading={flow.busy}
              disabled={
                !schoolLevel.trim() ||
                !currentGrade.trim() ||
                !goal.trim() ||
                !worry.trim()
              }
              size="cta"
            >
              {flow.session ? '다음 · 맞춤 문제 받기' : '문제 풀기 시작'}
            </Button>
          </Card.Content>
        </Card>
      ) : phase === 'declaration' ? (
        <div className="gap-grid-gap flex flex-col">
          <Card>
            <Card.Header>
              <div>
                <Card.Title>공부 의지 선언은 선택이에요</Card.Title>
                <Card.Description>
                  지금은 비공개로 저장하고, 가입 뒤 가림 미리보기를 확인해
                  공개할 수 있어요.
                </Card.Description>
              </div>
            </Card.Header>
            <Textarea
              aria-label="공부 의지 선언"
              rows={4}
              maxLength={2000}
              value={declaration}
              onChange={(event) => setDeclaration(event.target.value)}
            />
          </Card>
          <div className="gap-content-gap flex">
            <Button
              type="button"
              variant="outlined"
              size="cta"
              className="flex-1"
              onClick={() => setPhase('answers')}
            >
              이전
            </Button>
            <Button
              onClick={() => void flow.submit(declaration)}
              isLoading={flow.busy}
              size="cta"
              className="flex-1"
            >
              레벨 테스트 제출하기
            </Button>
          </div>
        </div>
      ) : flow.session ? (
        <div className="gap-grid-gap flex flex-col">
          {flow.loadingProblems && (
            <Slice3Status
              title="문제 세 개를 불러오고 있어요"
              description="정답과 해설은 받지 않고 문제 본문과 보기만 불러옵니다."
            />
          )}
          {!flow.loadingProblems && flow.problems.length === 0 && (
            <Card>
              <Card.Header>
                <div>
                  <Card.Title>문제를 불러오지 못했어요</Card.Title>
                  <Card.Description>
                    게스트 세션은 유지됩니다. 새 테스트를 만들지 않고 다시
                    불러와요.
                  </Card.Description>
                </div>
              </Card.Header>
              <Button
                variant="outlined"
                onClick={() => void flow.retryProblems()}
              >
                문제 다시 불러오기
              </Button>
            </Card>
          )}
          {flow.problems.length === 3 && (
            <p
              data-testid="level-pager-label"
              className="font-caption-heading text-gray-9"
            >
              {levelPagerLabel(probIdx, 3)}
            </p>
          )}
          {flow.problems.map((problem, index) => (
            // FDD LV5: 한 번에 한 문제만 보인다. 나머지는 접어 두되 입력 상태는 유지한다.
            <div
              key={problem.problemSetId}
              data-testid={`level-problem-${index}`}
              className={
                flow.problems.length === 3 && index !== probIdx
                  ? 'hidden'
                  : undefined
              }
            >
              <LevelProblemCard
                index={index}
                problem={problem}
                draft={flow.drafts[problem.problemSetId] ?? EMPTY_DRAFT}
                onAnswerChange={(answer) =>
                  flow.changeAnswer(problem.problemSetId, answer)
                }
                onAnswerSave={(answer) =>
                  void flow.saveAnswer(problem.problemSetId, answer)
                }
                onUpload={(file) =>
                  flow.uploadHandwriting(problem.problemSetId, file)
                }
              />
            </div>
          ))}
          {flow.problems.length === 3 && (
            <div className="gap-content-gap flex">
              <Button
                type="button"
                variant="outlined"
                size="cta"
                className="flex-1"
                onClick={() => {
                  const prev = levelPagerPrev(probIdx);
                  if (prev.kind === 'problem') setProbIdx(prev.index);
                  else setPhase('profile');
                }}
              >
                이전
              </Button>
              <Button
                type="button"
                size="cta"
                className="flex-1"
                disabled={
                  probIdx < 2
                    ? (flow.drafts[flow.problems[probIdx]!.problemSetId]
                        ?.selectedAnswer ?? '') === ''
                    : uploadedCount < 3 || !answeredAll
                }
                onClick={() => {
                  const next = levelPagerNext(probIdx, 3);
                  if (next.kind === 'problem') setProbIdx(next.index);
                  else setPhase('declaration');
                }}
              >
                {probIdx < 2 ? '다음 문제' : `${uploadedCount}/3 올림 · 다음`}
              </Button>
            </div>
          )}
        </div>
      ) : null}
      {flow.error && (
        <p
          role="alert"
          className="font-body2-heading text-system-warning"
        >
          {flow.error}
        </p>
      )}
    </LevelFrame>
  );
};
