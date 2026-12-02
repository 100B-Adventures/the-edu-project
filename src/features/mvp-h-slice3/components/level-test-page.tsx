'use client';

import { useEffect, useState } from 'react';

import Link from 'next/link';

import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { Input } from '@/shared/components/ui/input';
import { Select } from '@/shared/components/ui/select';
import { Textarea } from '@/shared/components/ui/textarea';

import { useLevelTestFlow } from '../hooks/use-level-test-flow';
import { checkoutHref, useSalesOffers } from '../hooks/use-sales-offers';
import { deriveLevelStep } from '../model/level-steps';
import type { LevelAnswerDraft } from '../model/types';
import { LevelProblemCard } from './level-problem-card';
import { LevelFrame } from './level-step-rail';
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
  const [phase, setPhase] = useState<'readiness' | 'profile' | 'answers'>(
    'readiness'
  );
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
    return (
      <LevelFrame
        step={step}
        eyebrow="레벨 테스트 결과"
        title={
          waiting
            ? '선생님이 답안을 직접 확인하고 있어요'
            : '진단 결과가 준비됐어요'
        }
        description={flow.result.disclaimer}
      >
        <Slice3Status
          title={flow.result.summary}
          description={
            waiting
              ? '제출한 답안은 저장됐어요. 다시 풀지 않아도 됩니다.'
              : '확정 등급이 아니라 다음 학습 방향을 정하기 위한 참고 결과예요.'
          }
        />
        {!waiting && flow.result.status === 'DONE' && flow.result.report ? (
          <div className="gap-block-gap grid">
            <Card>
              <Card.Header>
                <div>
                  <Card.Title>
                    총점 {flow.result.report.totalScore}점
                  </Card.Title>
                  <Card.Description>
                    세 문제의 실제 채점 결과예요.
                  </Card.Description>
                </div>
              </Card.Header>
              <Card.Content className="gap-content-gap grid sm:grid-cols-3">
                {flow.result.report.gauge.map((item) => (
                  <div
                    key={item.name}
                    className="border-line-line1 rounded-card p-card-pad border"
                  >
                    <p className="font-caption-heading text-gray-9">
                      {item.name}
                    </p>
                    <p className="font-headline2-heading text-text-main">
                      {item.score}점
                    </p>
                  </div>
                ))}
              </Card.Content>
            </Card>
            <div className="gap-grid-gap grid md:grid-cols-3">
              {flow.result.report.sections.map((section) => (
                <Card key={section.name}>
                  <Card.Header>
                    <div>
                      <Card.Title>
                        {section.name} · {section.score}점
                      </Card.Title>
                      <Card.Description>{section.comment}</Card.Description>
                    </div>
                  </Card.Header>
                </Card>
              ))}
            </div>
            <Card>
              <Card.Header>
                <div>
                  <Card.Title>풀이 습관</Card.Title>
                  <Card.Description>
                    {flow.result.report.styleComment}
                  </Card.Description>
                </div>
              </Card.Header>
              <Card.Content>
                <p className="font-caption-normal text-gray-9">
                  {flow.result.report.disclaimer}
                </p>
              </Card.Content>
            </Card>
          </div>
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
      </LevelFrame>
    );
  }

  return (
    <LevelFrame
      step={step}
      eyebrow="25분 진단"
      title="어디서 막히는지부터 찾아볼게요"
      description="정답 개수로 줄 세우지 않고, 풀이에서 다음 학습 실마리를 찾습니다."
    >
      {phase === 'readiness' ? (
        <Card>
          <Card.Header>
            <div>
              <Card.Title>시작 전 확인</Card.Title>
              <Card.Description>
                종이와 펜을 준비하고, 중간에 나가도 이어서 할 수 있어요.
              </Card.Description>
            </div>
          </Card.Header>
          <Card.Content className="gap-content-gap flex flex-col">
            {[
              '25분 동안 내 힘으로 세 문제를 풀 수 있어요.',
              '정답보다 풀이 과정과 막힌 지점을 남길게요.',
              '결과는 선생님 확인 뒤 확정된다는 걸 이해했어요.',
            ].map((label, index) => (
              <label
                key={label}
                className="font-body2-normal text-text-main min-h-touch-min flex items-center gap-3"
              >
                <input
                  type="checkbox"
                  checked={readiness[index]}
                  onChange={(event) =>
                    setReadiness((current) =>
                      current.map((value, itemIndex) =>
                        itemIndex === index ? event.target.checked : value
                      )
                    )
                  }
                />
                {label}
              </label>
            ))}
            <label className="font-body2-normal text-text-main min-h-touch-min flex items-center gap-3">
              <input
                type="checkbox"
                checked={privacyConsent}
                onChange={(event) => setPrivacyConsent(event.target.checked)}
              />
              레벨 테스트 진행을 위한 개인정보 처리에 동의해요.
            </label>
            <label className="font-body2-normal text-text-main min-h-touch-min flex items-center gap-3">
              <input
                type="checkbox"
                checked={aiConsent}
                onChange={(event) => setAiConsent(event.target.checked)}
              />
              답안의 AI 보조 분석에 동의해요. 거절해도 선생님이 확인해요.
            </label>
            <Button
              onClick={() => setPhase('profile')}
              disabled={!readiness.every(Boolean) || !privacyConsent}
              size="cta"
            >
              레벨 테스트 시작하기
            </Button>
            {(!readiness.every(Boolean) || !privacyConsent) && (
              <div className="gap-content-gap flex flex-wrap">
                <Button
                  asChild
                  variant="outlined"
                >
                  <Link href="/library">전자책부터 둘러보기</Link>
                </Button>
                <Button
                  asChild
                  variant="ghost"
                >
                  <Link href="/consult">고민 상담 보기</Link>
                </Button>
              </div>
            )}
          </Card.Content>
        </Card>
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
            <Input
              aria-label="학년"
              value={schoolLevel}
              onChange={(event) => setSchoolLevel(event.target.value)}
              maxLength={30}
              placeholder="예: 고2"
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
            <Input
              aria-label="목표"
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
              maxLength={200}
              placeholder="58일 뒤 바꾸고 싶은 것"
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
              onClick={() => void start()}
              isLoading={flow.busy}
              disabled={
                !schoolLevel.trim() ||
                !currentGrade.trim() ||
                !goal.trim() ||
                !worry.trim()
              }
              size="cta"
            >
              문제 풀기 시작
            </Button>
          </Card.Content>
        </Card>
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
          {flow.problems.map((problem, index) => (
            <LevelProblemCard
              key={problem.problemSetId}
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
          ))}
          {flow.problems.length === 3 && (
            <>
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
              <Button
                onClick={() => void flow.submit(declaration)}
                isLoading={flow.busy}
                size="cta"
              >
                답안 접수하기
              </Button>
            </>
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
