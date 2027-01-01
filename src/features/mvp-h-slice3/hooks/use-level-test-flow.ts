'use client';

import { useCallback, useContext, useEffect, useRef, useState } from 'react';

import { SessionProviderContext } from '@/providers/session/session-context';
import axios from 'axios';

import { claimStartedTest } from '../api/adopt-level-device';
import { slice3Repository } from '../api/slice3.repository';
import {
  forgetGuestLevelTest,
  rememberGuestLevelTest,
} from '../model/guest-level-result';
import {
  LEVEL_RESUME_KEY,
  clearFreshStart,
  dropLevelGuestToken,
  enforceLevelOwner,
  hasFreshStart,
  markFreshStart,
  saveLevelOwner as saveStartOwner,
} from '../model/level-device';
import type {
  LevelAnswerDraft,
  LevelProblem,
  LevelResult,
  LevelSession,
  LevelStartInput,
} from '../model/types';
import { useLevelResultPoll } from './use-level-result-poll';

type ResumeSnapshot = {
  testId: number;
  drafts: Record<number, LevelAnswerDraft>;
  profile?: LevelStartInput;
};

const readSnapshot = (): ResumeSnapshot | null => {
  try {
    const value = window.localStorage.getItem(LEVEL_RESUME_KEY);
    if (!value) return null;
    const parsed = JSON.parse(value) as Partial<ResumeSnapshot>;
    if (
      typeof parsed.testId !== 'number' ||
      !parsed.drafts ||
      typeof parsed.drafts !== 'object'
    ) {
      window.localStorage.removeItem(LEVEL_RESUME_KEY);
      return null;
    }
    return parsed as ResumeSnapshot;
  } catch {
    window.localStorage.removeItem(LEVEL_RESUME_KEY);
    return null;
  }
};

/** 계정에 이어받은 테스트의 이어 풀기 저장본을 지운다. 그 뒤 /level 은 새 테스트 화면으로 열린다. */
export const clearResumeSnapshot = (testId: number) => {
  if (readSnapshot()?.testId === testId) {
    window.localStorage.removeItem(LEVEL_RESUME_KEY);
  }
};

/** `/level?result=번호` 로 지난 결과를 열러 들어왔으면 그 번호. */
export const readAskedResultId = (): number | null => {
  const id = Number(new URLSearchParams(window.location.search).get('result'));
  return Number.isInteger(id) && id > 0 ? id : null;
};

const errorCode = (error: unknown) => {
  if (!axios.isAxiosError(error)) return '';
  const data = error.response?.data as
    | { code?: string; errorCode?: string; data?: { code?: string } }
    | undefined;
  return data?.errorCode ?? data?.data?.code ?? data?.code ?? '';
};

const isExpired = (error: unknown) =>
  axios.isAxiosError(error) &&
  (error.response?.status === 404 ||
    errorCode(error) === 'LEVEL_TEST_NOT_FOUND');

const isClosed = (error: unknown) =>
  axios.isAxiosError(error) && errorCode(error) === 'LEVEL_TEST_CLOSED';

/** 응답 자체를 못 받은 실패만 연결 문제다. */
const isOffline = (error: unknown) =>
  axios.isAxiosError(error) && !error.response;

/** 접수 뒤 다시 읽어야 하는데 못 읽은 상태. resume 은 문제 조회, result 는 결과 조회에서 막혔다. */
export type LevelLoadFailure = {
  testId: number;
  stage: 'resume' | 'result';
  offline: boolean;
  count: number;
};

const failedAgain =
  (testId: number, stage: LevelLoadFailure['stage'], offline: boolean) =>
  (previous: LevelLoadFailure | null): LevelLoadFailure => ({
    testId,
    stage,
    offline,
    count: previous?.testId === testId ? previous.count + 1 : 1,
  });

const draftsFromProblems = (
  problems: LevelProblem[],
  saved: Record<number, LevelAnswerDraft>
) =>
  Object.fromEntries(
    problems.map((problem) => {
      const local = saved[problem.problemSetId];
      return [
        problem.problemSetId,
        {
          selectedAnswer:
            local?.selectedAnswer ?? problem.submittedAnswer ?? '',
          elapsedSeconds: local?.elapsedSeconds ?? 0,
          handwritingMediaId:
            local?.handwritingMediaId ?? problem.handwritingMediaId,
        } satisfies LevelAnswerDraft,
      ];
    })
  );

/** 새 토큰에 적을 주인. 비회원은 null, 로그인인데 회원 번호를 모르면 적지 않는다. */
const ownerOf = (
  viewer: { status: string; member: { id: number } | null } | null | undefined
) => (viewer?.status !== 'authenticated' ? null : viewer.member?.id);

export const useLevelTestFlow = () => {
  const startedAtRef = useRef(Date.now());
  const sessionContext = useContext(SessionProviderContext);
  const sessionRef = useRef(sessionContext);
  sessionRef.current = sessionContext;
  const testIdRef = useRef<number | null>(null);
  const profileRef = useRef<LevelStartInput | null>(null);
  const [session, setSession] = useState<LevelSession | null>(null);
  const [profile, setProfile] = useState<LevelStartInput | null>(null);
  const [problems, setProblems] = useState<LevelProblem[]>([]);
  const [drafts, setDrafts] = useState<Record<number, LevelAnswerDraft>>({});
  const [result, setResult] = useState<LevelResult | null>(null);
  const [failure, setFailure] = useState<LevelLoadFailure | null>(null);
  const loadOfflineRef = useRef(false);
  /** 접수한 테스트의 결과가 404 라서 만료 화면으로 갔다. */
  const [expiredSubmitted, setExpiredSubmitted] = useState(false);
  const [readingResult, setReadingResult] = useState(false);
  const [loadingResume, setLoadingResume] = useState(true);
  const [loadingProblems, setLoadingProblems] = useState(false);
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState('');
  /** 실전편 사진(선택 단계): 올린 미디어 번호. 문제 필기와 따로 둔다. */
  const [photoMediaId, setPhotoMediaId] = useState<number | null>(null);

  const persist = useCallback(
    (nextDrafts: Record<number, LevelAnswerDraft>) => {
      if (testIdRef.current === null) return;
      window.localStorage.setItem(
        LEVEL_RESUME_KEY,
        JSON.stringify({
          testId: testIdRef.current,
          drafts: nextDrafts,
          ...(profileRef.current ? { profile: profileRef.current } : {}),
        })
      );
    },
    []
  );

  const loadProblems = useCallback(
    async (testId: number, savedDrafts: Record<number, LevelAnswerDraft>) => {
      setLoadingProblems(true);
      setError('');
      try {
        const payload = await slice3Repository.levelProblems(testId);
        if (payload.problems.length !== 3) {
          throw new Error('INVALID_LEVEL_PROBLEM_COUNT');
        }
        const nextDrafts = draftsFromProblems(payload.problems, savedDrafts);
        setSession({
          testId: payload.testId,
          currentStep: payload.currentStep,
          status: payload.status,
          problemSetIds: payload.problems.map(
            (problem) => problem.problemSetId
          ),
          answers: Object.fromEntries(
            payload.problems
              .filter((problem) => problem.submittedAnswer !== null)
              .map((problem) => [
                problem.problemSetId,
                problem.submittedAnswer ?? '',
              ])
          ),
        });
        setProblems(payload.problems);
        setDrafts(nextDrafts);
        persist(nextDrafts);
        return payload;
      } catch (loadError) {
        loadOfflineRef.current = isOffline(loadError);
        if (isExpired(loadError)) {
          window.localStorage.removeItem(LEVEL_RESUME_KEY);
          setExpired(true);
        } else {
          setError(
            '문제 세 개를 불러오지 못했어요. 작성한 정보는 남아 있으니 다시 불러와 주세요.'
          );
        }
        return null;
      } finally {
        setLoadingProblems(false);
      }
    },
    [persist]
  );

  const readResult = useCallback(async (testId: number) => {
    setReadingResult(true);
    try {
      setResult(await slice3Repository.levelResult(testId));
      setFailure(null);
      setError('');
    } catch (resultError) {
      if (isExpired(resultError)) {
        window.localStorage.removeItem(LEVEL_RESUME_KEY);
        setExpired(true);
        setExpiredSubmitted(true);
        setFailure(null);
      } else {
        setFailure(failedAgain(testId, 'result', isOffline(resultError)));
      }
    } finally {
      setReadingResult(false);
    }
  }, []);

  /** 문제를 다시 읽고, 이미 접수한 테스트면 결과까지 읽는다. */
  const resume = useCallback(
    async (testId: number, drafts: Record<number, LevelAnswerDraft>) => {
      const payload = await loadProblems(testId, drafts);
      if (!payload) return false;
      if (payload.status !== 'IN_PROGRESS') await readResult(testId);
      else setFailure(null);
      return true;
    },
    [loadProblems, readResult]
  );

  // 이어 풀던 테스트는 손님 주소, 지난 기록에서 연 결과는 회원 주소로 다시 읽는다.
  const poll = useLevelResultPoll(
    result,
    (testId) =>
      testId === testIdRef.current
        ? slice3Repository.levelResult(testId)
        : slice3Repository.memberLevelResult(testId),
    setResult
  );

  const openSession = useCallback(
    async (
      input: LevelStartInput,
      savedDrafts: Record<number, LevelAnswerDraft> = {}
    ) => {
      setExpired(false);
      profileRef.current = input;
      setProfile(input);
      // 누가 시작했는지 토큰에 적는다. 다른 사람이 이 기기를 열면 버린다(level-device).
      const viewer = sessionRef.current;
      const owner = ownerOf(viewer);
      if (owner !== undefined) saveStartOwner(owner);
      let nextSession = await slice3Repository.startLevel(input);
      // 만료 화면에서 새로 시작했는데 서버가 이미 제출한 테스트를 돌려주면, 새 토큰으로 다시 시작한다.
      if (hasFreshStart() && nextSession.status === 'SUBMITTED') {
        dropLevelGuestToken();
        saveStartOwner(ownerOf(viewer) ?? null);
        nextSession = await slice3Repository.startLevel(input);
      }
      clearFreshStart();
      // 로그인한 학생이면 이 레벨 테스트를 내 것으로 승계한다(오늘 화면 단계 배지가 읽는다). 실패는 흐름을 막지 않는다.
      if (viewer?.status === 'authenticated') {
        void claimStartedTest(viewer.member?.id);
      } else {
        rememberGuestLevelTest(nextSession.testId);
      }
      testIdRef.current = nextSession.testId;
      setSession(nextSession);
      window.localStorage.setItem(
        LEVEL_RESUME_KEY,
        JSON.stringify({
          testId: nextSession.testId,
          drafts: savedDrafts,
          profile: input,
        })
      );
      if (nextSession.status === 'SUBMITTED') {
        await readResult(nextSession.testId);
        return;
      }
      await loadProblems(nextSession.testId, savedDrafts);
    },
    [loadProblems, readResult]
  );

  useEffect(() => {
    // 지난 결과를 열러 온 회원에게는 이어 풀기를 하지 않는다. 만료된 비회원 테스트가 결과를 덮지 않게(openPastResult 가 읽는다).
    // 세션을 모를 때는 이 훅이 아직 마운트되지 않는다(LevelTestPage).
    if (
      readAskedResultId() !== null &&
      sessionRef.current?.status === 'authenticated'
    ) {
      return;
    }
    // 비회원에게는 주인이 있거나 모르는 저장본을 읽기 전에 버린다.
    const status = sessionRef.current?.status;
    if (status === undefined || status === 'unauthenticated') {
      enforceLevelOwner(null);
    }
    const snapshot = readSnapshot();
    if (!snapshot) {
      setLoadingResume(false);
      return;
    }
    testIdRef.current = snapshot.testId;
    profileRef.current = snapshot.profile ?? null;
    setProfile(snapshot.profile ?? null);
    void resume(snapshot.testId, snapshot.drafts)
      .then((loaded) => {
        // 만료면 만료 화면이 먼저다. 그 밖에는 이어오기 실패 화면에서 다시 읽는다.
        if (!loaded)
          setFailure(
            failedAgain(snapshot.testId, 'resume', loadOfflineRef.current)
          );
      })
      .finally(() => setLoadingResume(false));
  }, [resume]);

  const start = async (input: LevelStartInput) => {
    setBusy(true);
    setError('');
    startedAtRef.current = Date.now();
    try {
      await openSession(input);
    } catch (startError) {
      if (isExpired(startError)) setExpired(true);
      else
        setError(
          '레벨 테스트를 시작하지 못했어요. 잠시 뒤 다시 시도해 주세요.'
        );
    } finally {
      setBusy(false);
      setLoadingResume(false);
    }
  };

  const changeAnswer = (problemSetId: number, selectedAnswer: string) => {
    setDrafts((current) => {
      const next = {
        ...current,
        [problemSetId]: {
          ...(current[problemSetId] ?? {
            elapsedSeconds: 0,
            handwritingMediaId: null,
          }),
          selectedAnswer,
        },
      };
      persist(next);
      return next;
    });
  };

  const saveAnswer = async (problemSetId: number, answer?: string) => {
    if (!session) return;
    const draft = drafts[problemSetId];
    const selectedAnswer = answer ?? draft?.selectedAnswer ?? '';
    if (!selectedAnswer.trim()) return;
    try {
      await slice3Repository.answerLevel(
        session.testId,
        problemSetId,
        selectedAnswer,
        {
          elapsedSeconds: Math.max(
            draft?.elapsedSeconds ?? 0,
            Math.round((Date.now() - startedAtRef.current) / 1000)
          ),
          handwritingMediaId: draft?.handwritingMediaId ?? null,
        }
      );
    } catch (saveError) {
      if (isClosed(saveError)) {
        await readResult(session.testId);
      } else if (isExpired(saveError)) {
        window.localStorage.removeItem(LEVEL_RESUME_KEY);
        setExpired(true);
      } else {
        setError('답안을 저장하지 못했어요. 화면의 답안은 그대로 남아 있어요.');
      }
    }
  };

  const uploadHandwriting = async (problemSetId: number, file: File) => {
    if (!session) throw new Error('LEVEL_TEST_SESSION_REQUIRED');
    const mediaId = await slice3Repository.uploadLevelHandwriting(
      session.testId,
      file
    );
    const answer = drafts[problemSetId]?.selectedAnswer;
    if (answer?.trim()) {
      await slice3Repository.answerLevel(session.testId, problemSetId, answer, {
        elapsedSeconds: Math.round((Date.now() - startedAtRef.current) / 1000),
        handwritingMediaId: mediaId,
      });
    }
    setDrafts((current) => {
      const next = {
        ...current,
        [problemSetId]: {
          ...(current[problemSetId] ?? {
            selectedAnswer: '',
            elapsedSeconds: 0,
          }),
          handwritingMediaId: mediaId,
        },
      };
      persist(next);
      return next;
    });
    return mediaId;
  };

  const uploadFlowPhoto = async (file: File) => {
    if (!session) throw new Error('LEVEL_TEST_SESSION_REQUIRED');
    const mediaId = await slice3Repository.uploadLevelHandwriting(
      session.testId,
      file
    );
    setPhotoMediaId(mediaId);
    return mediaId;
  };

  /** 자기선언 쓰기에 다녀온 뒤 올려 둔 사진을 이어받는다(M98). */
  const restoreFlowPhoto = useCallback(
    (mediaId: number) => setPhotoMediaId(mediaId),
    []
  );

  const removeFlowPhoto = () => setPhotoMediaId(null);

  const submit = async (declaration: string) => {
    if (!session) return;
    const missing = problems.some(
      (problem) => !drafts[problem.problemSetId]?.selectedAnswer.trim()
    );
    if (missing) {
      setError('세 문제의 답을 모두 골라 주세요.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      for (const problem of problems) {
        const draft = drafts[problem.problemSetId];
        if (!draft) continue;
        await slice3Repository.answerLevel(
          session.testId,
          problem.problemSetId,
          draft.selectedAnswer,
          {
            elapsedSeconds: Math.max(
              draft.elapsedSeconds,
              Math.round((Date.now() - startedAtRef.current) / 1000)
            ),
            handwritingMediaId: draft.handwritingMediaId,
          }
        );
      }
      if (declaration.trim()) {
        await slice3Repository.createGuestDeclaration(
          session.testId,
          declaration
        );
      }
      const photoConsent = profileRef.current?.aiPhotoConsent;
      setResult(
        await slice3Repository.submitLevel(
          session.testId,
          ...(photoConsent ? ([photoConsent] as const) : [])
        )
      );
    } catch (submitError) {
      if (isClosed(submitError)) {
        await readResult(session.testId);
      } else if (isExpired(submitError)) {
        window.localStorage.removeItem(LEVEL_RESUME_KEY);
        setExpired(true);
      } else {
        // 응답을 못 받았으면 서버는 접수했을 수 있다. 다시 누르면 닫힌 테스트의 결과를 읽는다.
        setError(
          isOffline(submitError)
            ? '접수됐는지 확인하지 못했어요. 작성한 내용은 이 기기에 남아 있어요. 다시 눌러 주세요.'
            : '답안을 접수하지 못했어요. 작성한 내용은 이 기기에 남아 있어요.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  /** unlessSubmitted: 만료 화면의 새 시작. 제출 전 테스트는 그대로 이어 쓴다. newToken: 같은 토큰에는 서버가 지난 테스트를 돌려주므로, 다시 받기는 토큰을 새로 받는다(A214). */
  const restart = ({ newToken = false, unlessSubmitted = false } = {}) => {
    if (unlessSubmitted) markFreshStart();
    else clearFreshStart();
    if (newToken) dropLevelGuestToken();
    window.localStorage.removeItem(LEVEL_RESUME_KEY);
    testIdRef.current = null;
    profileRef.current = null;
    setSession(null);
    setProfile(null);
    setProblems([]);
    setDrafts({});
    setResult(null);
    setFailure(null);
    setExpiredSubmitted(false);
    setExpired(false);
    setError('');
  };

  /** FDD LV13: 지난 레벨 테스트 결과를 연다(GET /student/level-tests/{id}/result, 손님 토큰 불필요). 못 읽으면 이유를 error 로 남긴다. */
  const openPastResult = async (testId: number) => {
    try {
      setResult(await slice3Repository.memberLevelResult(testId));
      setError('');
      forgetGuestLevelTest(testId);
    } catch {
      setError('지난 결과를 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    } finally {
      setLoadingResume(false);
    }
  };

  return {
    openPastResult,
    session,
    profile,
    problems,
    drafts,
    result,
    loadFailure: result === null ? failure : null,
    reloading: readingResult || loadingProblems,
    retryLoad: async () => {
      if (!failure) return;
      if (failure.stage === 'result') return readResult(failure.testId);
      if (!(await resume(failure.testId, readSnapshot()?.drafts ?? {})))
        setFailure(
          failedAgain(failure.testId, 'resume', loadOfflineRef.current)
        );
    },
    expiredSubmitted,
    analysisStalled: poll.stalled,
    recheckAnalysis: poll.recheck,
    loadingResume,
    loadingProblems,
    busy,
    expired,
    error,
    photoMediaId,
    uploadFlowPhoto,
    restoreFlowPhoto,
    removeFlowPhoto,
    setError,
    start,
    changeAnswer,
    saveAnswer,
    uploadHandwriting,
    submit,
    restart,
    retryProblems: () =>
      session ? resume(session.testId, drafts) : Promise.resolve(),
  };
};
