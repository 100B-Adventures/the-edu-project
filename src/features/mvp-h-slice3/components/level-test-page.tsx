'use client';

import { useContext, useEffect, useRef, useState } from 'react';

import Link from 'next/link';

import { useShellSub } from '@/features/app-shell/model/shell-sub';
import { SessionProviderContext } from '@/providers/session/session-context';
import { useOnline } from '@/shared/components/screen-state';
import { Button } from '@/shared/components/ui/button';
import { Card } from '@/shared/components/ui/card';
import { PUBLIC } from '@/shared/constants';
import { useMemberStore } from '@/store';
import { Share2 } from 'lucide-react';

import { slice3Repository } from '../api/slice3.repository';
import { useLevelDeviceGate } from '../hooks/use-level-device-gate';
import {
  readAskedResultId,
  useLevelTestFlow,
} from '../hooks/use-level-test-flow';
import { checkoutHref, useSalesOffers } from '../hooks/use-sales-offers';
import { useSlice3Resource } from '../hooks/use-slice3-resource';
import {
  EMPTY_LEVEL_FORM,
  type LevelFormState,
  buildStartInput,
  canLeaveLevelForm,
  levelFormFromProfile,
  levelProblemsEyebrow,
} from '../model/level-form';
import { levelSaveHref } from '../model/level-pager';
import {
  clearLevelPhoto,
  readLevelPhoto,
  saveLevelPhoto,
} from '../model/level-photo-resume';
import { type LevelStepKey, deriveLevelStep } from '../model/level-steps';
import type { LevelAnswerDraft, Program } from '../model/types';
import { LevelForm } from './level-form';
import { LevelIntro, LevelIntroHeading, LevelRoute } from './level-intro';
import { LevelProblemCard } from './level-problem-card';
import { LevelResultHeading, LevelResultReport } from './level-result-report';
import {
  LevelLoadFailed,
  LevelResultWaiting,
  LevelRetake,
} from './level-result-status';
import { LevelSessionCheck } from './level-session-check';
import { LevelShare } from './level-share';
import { LevelFrame } from './level-step-rail';
import { PastLevelTests } from './past-level-tests';
import { Slice3Status } from './slice3-layout';

const EMPTY_DRAFT: LevelAnswerDraft = {
  selectedAnswer: '',
  elapsedSeconds: 0,
  handwritingMediaId: null,
};

const DEFAULT_COHORT_LABEL = '1기';

const LevelTestContent = () => {
  const flow = useLevelTestFlow();
  const online = useOnline();
  const [aiConsent, setAiConsent] = useState(false);
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [readiness, setReadiness] = useState([false, false, false]);
  const guest = useContext(SessionProviderContext)?.status !== 'authenticated';
  const memberName = useMemberStore((state) => state.member?.name);
  const [phase, setPhase] = useState<
    'readiness' | 'profile' | 'answers' | 'photo'
  >('readiness');
  const [form, setForm] = useState<LevelFormState>(EMPTY_LEVEL_FORM);
  // 튜토리얼 끝 화면 '내 레벨 결과 보기'(/level?result=번호): 로그인한 학생이 마친 레벨 테스트 결과를 바로 연다(PRD AC-61j).
  const { openPastResult } = flow;
  useEffect(() => {
    if (guest) return;
    const id = readAskedResultId();
    if (id !== null) void openPastResult(id);
    // 주소의 결과 번호는 처음 한 번만 연다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guest]);
  /** 결과를 받은 뒤 보는 화면: 결과 → 결과 공유 → 신청·결제(시안 level.html 단계 6·7·8). */
  const [view, setView] = useState<'result' | 'share' | 'ok'>('result');
  const [program, setProgram] = useState<Program | null>(null);
  const [retake, setRetake] = useState(false);
  const [photo, setPhoto] = useState<{
    name: string;
    preview: string | null;
    failed: string;
  } | null>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const offers = useSalesOffers();
  const catalog = useSlice3Resource(slice3Repository.publicCatalog);
  // 12-21 결정: 오독공은 정원·시작일 없이 1:1 결제 뒤 참여를 관리하고, 기수 이름(1기·2기)만 소속감용으로 보인다.
  // 기수 이름은 서버 설정(odokgong.catalog.cohort-label, 기본 1기)이 주고 알약 자리가 비지 않도록 서버가 못 답해도 1기로 둔다.
  const cohortLabel = catalog.data?.cohortLabel ?? DEFAULT_COHORT_LABEL;
  useShellSub(`오독공 ${cohortLabel}`);

  // 자기선언 쓰기(M98)에 다녀오면 사진 단계와 올린 사진을 그대로 이어받는다.
  const { restoreFlowPhoto } = flow;
  const sessionTestId = flow.session?.testId ?? null;
  useEffect(() => {
    if (sessionTestId === null) return;
    const saved = readLevelPhoto(sessionTestId);
    if (saved) {
      restoreFlowPhoto(saved.mediaId);
      setPhoto({ name: saved.name, preview: saved.preview, failed: '' });
      setPhase('photo');
      return;
    }
    setPhase((current) => (current === 'photo' ? current : 'answers'));
  }, [sessionTestId, restoreFlowPhoto]);

  // 결과를 받은 뒤에만 지운다. 제출이 실패하면 올린 사진이 그대로 이어져야 한다.
  useEffect(() => {
    if (flow.result) clearLevelPhoto();
  }, [flow.result]);

  useEffect(() => {
    if (!flow.profile) return;
    setForm(levelFormFromProfile(flow.profile));
  }, [flow.profile]);

  // 58일 회원이면 첫 화면이 "다시 받기"로 바뀐다(시안 level.html `ROLE==='paid'`, A214). 비회원·무료는 묻지 않는다.
  useEffect(() => {
    if (guest) return;
    let active = true;
    void slice3Repository
      .programOrNull()
      .then((next) => active && setProgram(next))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [guest]);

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
    resultStatus: flow.result
      ? flow.result.aiState === 'PENDING'
        ? 'QUEUED'
        : flow.result.status
      : flow.loadFailure?.stage === 'result'
        ? 'UNREAD'
        : null,
    shared: view === 'share',
    applying: view === 'ok',
  });

  const start = () =>
    flow.start(buildStartInput(form, { privacyConsent, aiConsent }));

  const pickPhoto = async (file: File) => {
    if (!flow.session) return;
    if (file.type !== 'image/png') {
      setPhoto({
        name: file.name,
        preview: null,
        failed: '사진은 PNG 파일만 올릴 수 있어요.',
      });
      return;
    }
    try {
      const mediaId = await flow.uploadFlowPhoto(file);
      const preview = await new Promise<string | null>((resolve) => {
        const reader = new FileReader();
        reader.addEventListener('load', () =>
          resolve(typeof reader.result === 'string' ? reader.result : null)
        );
        reader.addEventListener('error', () => resolve(null));
        reader.readAsDataURL(file);
      });
      setPhoto({ name: file.name, preview, failed: '' });
      saveLevelPhoto({
        testId: flow.session.testId,
        mediaId,
        name: file.name,
        preview,
      });
    } catch {
      setPhoto({
        name: file.name,
        preview: null,
        failed: '사진을 올리지 못했어요. 다시 골라 주세요.',
      });
    }
  };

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
          description="새 테스트를 만들지 않고, 이 기기에서 보던 테스트를 확인해요."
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
        description="시간이 지났거나 이 기기에서 보던 테스트가 아니에요."
      >
        <Slice3Status
          title="새 테스트로 다시 시작해 주세요"
          description={
            flow.expiredSubmitted
              ? '접수한 답안의 결과를 이 기기에서 열 수 없어요. 새 테스트에는 섞이지 않아요.'
              : '이전 답안은 보내지지 않으며, 새 테스트에는 섞이지 않아요.'
          }
        />
        <Button
          size="cta"
          onClick={() => {
            flow.restart({ unlessSubmitted: true });
            setPhase('readiness');
          }}
        >
          새 레벨 테스트 시작
        </Button>
      </LevelFrame>
    );
  }

  // 결과를 받은 뒤 단계 줄에서 눌러 돌아갈 수 있는 곳은 끝낸 결과·공유 단계뿐이다(제출 뒤 응시 단계는 닫힌다).
  const goResultStep = (key: LevelStepKey) => {
    if (key === 'result') setView('result');
    else if (key === 'share') setView('share');
  };
  const canGoResultStep = (key: LevelStepKey) =>
    key === 'result' || key === 'share';

  if (flow.loadFailure) {
    return (
      <LevelLoadFailed
        step={step}
        failure={flow.loadFailure}
        busy={flow.reloading}
        onRetry={() => void flow.retryLoad()}
      />
    );
  }

  if (flow.result && view === 'ok') {
    const programOffer = offers.data?.program ?? null;
    return (
      <LevelFrame
        step={step}
        onStep={goResultStep}
        canGo={canGoResultStep}
        eyebrow="신청·결제"
        title="함께 시작해 봐요"
        description="결과를 확인했다면 프로그램을 시작할 수 있어요."
      >
        <Card data-testid="level-apply-box">
          <Card.Header>
            <div>
              <Card.Title>58일 프로그램</Card.Title>
              <Card.Description>
                {programOffer
                  ? `${programOffer.price.toLocaleString('ko-KR')}원 · `
                  : ''}
                한 번 결제 · 결제는 다음 화면에서 한 번 더 확인해요
              </Card.Description>
            </div>
          </Card.Header>
          <Card.Footer className="gap-content-gap flex flex-wrap">
            <Button
              asChild
              size="cta"
            >
              <Link
                href={programOffer ? checkoutHref(programOffer) : '/program'}
              >
                결제하고 시작하기
              </Link>
            </Button>
            <Button
              variant="outlined"
              size="cta"
              onClick={() => setView('result')}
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

  if (flow.result && view === 'share') {
    return (
      <LevelFrame
        step={step}
        onStep={goResultStep}
        canGo={canGoResultStep}
        eyebrow="결과 공유"
        title="친구도 내 풀이로 받아 보게"
        description="공유는 눌러야만 가요. 결과는 내가 고른 곳으로만 보내져요."
      >
        <LevelShare
          testId={flow.result.testId}
          expectedGrade={flow.result.report?.expectedGrade ?? null}
          handwritingImageUrl={flow.result.report?.handwritingImageUrl ?? null}
          onBack={() => setView('result')}
          onNext={() => setView('ok')}
        />
      </LevelFrame>
    );
  }

  if (flow.result) {
    const waiting =
      flow.result.status === 'WAITING_TEACHER' ||
      flow.result.status === 'FAILED';
    const resultReport =
      !waiting && flow.result.status === 'DONE' ? flow.result.report : null;
    const photoCount = Object.values(flow.drafts).filter(
      (draft) => draft.handwritingMediaId !== null
    ).length;
    const hasHandwriting = photoCount > 0;
    return (
      <LevelFrame
        step={step}
        // 사진을 몇 장 읽었는지는 서버가 요약 끝에 적는다. 머리말은 사진을 분석했다고 말하지 않는다.
        eyebrow={resultReport ? 'AI 학습 리포트' : '레벨 테스트 결과'}
        title={
          flow.result.aiState === 'PENDING'
            ? '답안을 분석하고 있어요'
            : waiting
              ? '선생님이 직접 보고 알려 드려요'
              : '진단 결과가 준비됐어요'
        }
        description={resultReport?.styleComment ?? flow.result.disclaimer}
        heading={
          resultReport ? (
            <LevelResultHeading
              name={memberName}
              summary={flow.result.summary}
              expectedGrade={resultReport.expectedGrade}
              targetGrade={resultReport.targetGrade}
            />
          ) : undefined
        }
      >
        {waiting ? (
          <LevelResultWaiting
            result={flow.result}
            stalled={flow.analysisStalled}
            onRecheck={flow.recheckAnalysis}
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
            asChild
            size="cta"
          >
            <Link href="/program">58일 처방으로 시작하기</Link>
          </Button>
          <Button
            variant="outlined"
            size="cta"
            onClick={() => setView('share')}
          >
            <Share2
              aria-hidden="true"
              size={16}
            />
            결과 공유
          </Button>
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

  // FDD LV1: 제출 전에는 단계 줄에서 끝낸 단계(첫 화면·정보 입력·문제·사진)로 돌아갈 수 있다. 제출 뒤에는 닫힌다.
  const goStep = (key: LevelStepKey) => {
    if (key === 'intro') setPhase('readiness');
    else if (key === 'form') setPhase('profile');
    else if (key === 'probs') setPhase('answers');
    else if (key === 'photo') setPhase('photo');
  };

  if (program?.status === 'ACTIVE' && phase === 'readiness' && !retake) {
    return (
      <LevelFrame
        step={step}
        headerInBody
        eyebrow=""
        title=""
        description=""
      >
        <LevelRetake
          title={`${program.courseTitle} ${program.currentDay}일차 진행 중이에요`}
          confirm={flow.problems.length > 0 && !flow.result}
          onRetake={() => {
            flow.restart({ newToken: true });
            flow.removeFlowPhoto();
            clearLevelPhoto();
            setPhoto(null);
            setRetake(true);
            setReadiness([true, true, true]);
            setPhase('profile');
          }}
        />
        {!guest && (
          <PastLevelTests onOpen={(id) => void flow.openPastResult(id)} />
        )}
        {flow.error && (
          <p
            role="alert"
            data-testid="level-past-error"
            className="font-body2-heading text-system-warning"
          >
            {flow.error}
          </p>
        )}
      </LevelFrame>
    );
  }

  const startFailed =
    phase === 'profile' && !flow.session && Boolean(flow.error);

  return (
    <LevelFrame
      step={step}
      onStep={goStep}
      eyebrow={
        phase === 'readiness'
          ? `오독공 · ${cohortLabel}`
          : phase === 'answers'
            ? levelProblemsEyebrow(form)
            : phase === 'photo'
              ? '3 / 3 · 선택 항목'
              : '1 / 3'
      }
      title={
        phase === 'readiness'
          ? '25분 뒤, 내 풀이가 리포트가 돼요'
          : phase === 'photo'
            ? '실전편을 썼다면 사진 한 장을 더해요'
            : '지금 어디쯤인지 알려 주세요'
      }
      descriptionAsNote={phase === 'profile'}
      description={
        phase === 'readiness'
          ? '성적을 넣으면 현재 수준에 맞춘 문제를 고르고, AI 분석에 동의하면 문제마다 올린 풀이 사진까지 읽어 다음 공부 계획을 보여 줘요.'
          : phase === 'photo'
            ? '사진은 선택이에요. 지금은 AI 분석이나 선생님 확인에 쓰지 않고 올려 두기만 해요. 없어도 지금 풀이로 바로 분석해요.'
            : '최근 성적을 넣으면 그 범위와 목표 사이에서 지금 풀어야 할 문제를 바로 골라요.'
      }
      heading={phase === 'readiness' ? <LevelIntroHeading /> : undefined}
      headerInBody={phase === 'readiness'}
    >
      {!online && flow.session && (
        <div
          role="status"
          data-testid="level-offline"
          className="rounded-card bg-orange-1 p-card-pad font-body2-heading text-text-main"
        >
          인터넷이 끊겼어요. 답은 이 기기에 먼저 저장해 두고, 연결되면 제출할 수
          있어요.
        </div>
      )}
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
            aiConsent={aiConsent}
            onAiConsent={setAiConsent}
            onStart={() => setPhase('profile')}
            cohortText={cohortLabel}
            header={
              <header className="gap-content-gap shell:gap-3 flex flex-col">
                <LevelRoute />
                <p className="font-body2-heading text-orange-9 leading-normal font-extrabold">
                  {`오독공 · ${cohortLabel}`}
                </p>
                <LevelIntroHeading />
                <p className="font-body2-normal shell:font-body1-normal text-gray-10 mt-2 max-w-140 font-semibold!">
                  성적을 넣으면 현재 수준에 맞춘 문제를 고르고, AI 분석에
                  동의하면 문제마다 올린 풀이 사진까지 읽어 다음 공부 계획을
                  보여 줘요.
                </p>
              </header>
            }
          />
          {!guest && (
            <PastLevelTests onOpen={(id) => void flow.openPastResult(id)} />
          )}
        </>
      ) : phase === 'profile' ? (
        <LevelForm
          form={form}
          onChange={setForm}
          saveFailed={startFailed}
          busy={flow.busy}
          canNext={
            canLeaveLevelForm(form) && (privacyConsent || Boolean(flow.session))
          }
          privacyConsent={privacyConsent}
          onPrivacyConsent={setPrivacyConsent}
          onBack={() => setPhase('readiness')}
          onNext={() => (flow.session ? setPhase('answers') : void start())}
        />
      ) : phase === 'photo' ? (
        <div className="gap-block-gap flex flex-col">
          <div
            data-testid="level-photo"
            className="rounded-card border-line-line1 p-card-pad gap-content-gap flex flex-col border bg-white"
          >
            <span className="font-label-heading text-orange-10 border-orange-9 rounded-pill inline-flex h-8 items-center self-start border px-3">
              선택
            </span>
            {photo?.preview && (
              // eslint-disable-next-line @next/next/no-img-element -- 올리기 직후 로컬 미리보기라 Next Image 대상이 아니다.
              <img
                src={photo.preview}
                alt="실전편 회고와 다짐 사진"
                className="rounded-card border-line-line1 max-h-72 w-full border object-contain"
              />
            )}
            <b className="font-body1-heading text-text-main">
              {photo && !photo.failed
                ? '실전편 사진을 더했어요'
                : '실전편 사진 추가'}
            </b>
            <p className="font-body2-normal text-gray-10">
              패드나 종이에 쓴 회고·다짐 한 장이면 충분해요.
            </p>
            <input
              ref={photoInput}
              type="file"
              accept="image/png"
              className="sr-only"
              aria-label="실전편 사진 PNG"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void pickPhoto(file);
                event.target.value = '';
              }}
            />
            {photo && !photo.failed ? (
              <Button
                type="button"
                variant="outlined"
                className="self-start"
                onClick={() => {
                  flow.removeFlowPhoto();
                  clearLevelPhoto();
                  setPhoto(null);
                }}
              >
                사진 빼기
              </Button>
            ) : (
              <Button
                type="button"
                variant="outlined"
                className="self-start"
                onClick={() => photoInput.current?.click()}
              >
                사진 고르기
              </Button>
            )}
            {photo?.failed && (
              <p
                role="alert"
                className="font-caption-heading text-system-warning"
              >
                {photo.failed}
              </p>
            )}
            {/* M98(회장 원문 24330, 유저플로우 3.1.23): 사진을 올린 뒤 자기선언 쓰기로 가는 길. 사진 단계는 level-photo-resume 로 이어받는다. */}
            {photo && !photo.failed && (
              <Link
                href="/declarations/new?from=level"
                data-testid="level-declare-link"
                className="font-label-heading text-orange-10 min-h-touch-min inline-flex items-center self-start underline"
              >
                자기선언 쓰기
              </Link>
            )}
          </div>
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
              type="button"
              size="cta"
              className="flex-1"
              disabled={!online}
              isLoading={flow.busy}
              onClick={() => void flow.submit('')}
            >
              AI 분석 결과 바로 받기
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
                    보던 테스트는 그대로 있어요. 새 테스트를 만들지 않고 다시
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
          {/* 시안 probs: 문제 카드 세 개를 한 화면에 쌓는다. 답과 필기 입력은 모두 남는다. */}
          {flow.problems.map((problem, index) => (
            <div
              key={problem.problemSetId}
              data-testid={`level-problem-${index}`}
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
            <>
              {uploadedCount === 3 && !answeredAll && (
                <p
                  role="status"
                  className="font-caption-heading text-gray-9"
                >
                  세 문제의 답을 모두 골라 주세요.
                </p>
              )}
              <div className="gap-content-gap flex">
                <Button
                  type="button"
                  variant="outlined"
                  size="cta"
                  className="flex-1"
                  onClick={() => setPhase('profile')}
                >
                  이전
                </Button>
                <Button
                  type="button"
                  size="cta"
                  className="flex-1"
                  disabled={uploadedCount < 3 || !answeredAll}
                  onClick={() => setPhase('photo')}
                >
                  {uploadedCount}/3 올림 · 다음
                </Button>
              </div>
            </>
          )}
        </div>
      ) : null}
      {flow.error && !startFailed && (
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

/** 누가 보는지 정해지고 이 기기의 저장본이 그 사람 것으로 정리된 뒤에 화면을 연다. 사람이 바뀌면 새로 연다. */
export const LevelTestPage = () => {
  const gate = useLevelDeviceGate();
  if (gate.state !== 'ready') return <LevelSessionCheck gate={gate} />;
  return <LevelTestContent key={gate.viewer ?? 'guest'} />;
};
