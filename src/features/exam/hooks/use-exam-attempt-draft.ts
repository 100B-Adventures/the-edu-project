import { useEffect, useState } from 'react';

const PREFIX = 'odk:exam-attempt';

type Draft = { answers: Record<number, string>; startedAt: number };

const read = (key: string): Draft | null => {
  if (typeof window === 'undefined') return null;
  try {
    const draft = JSON.parse(
      window.sessionStorage.getItem(key) ?? 'null'
    ) as Draft | null;
    return draft && typeof draft.startedAt === 'number' ? draft : null;
  } catch {
    return null;
  }
};

/** 새로고침·화면 교체에도 시험 답과 시작 시각이 남게 이 탭에 둔다. 제출에 성공하면 비운다. */
export const useExamAttemptDraft = (attemptId: number) => {
  const key = `${PREFIX}:${attemptId}`;
  const [initial] = useState<Draft>(
    () => read(key) ?? { answers: {}, startedAt: Date.now() }
  );
  const [answers, setAnswers] = useState<Record<number, string>>(
    initial.answers
  );
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    try {
      if (submitted) window.sessionStorage.removeItem(key);
      else
        window.sessionStorage.setItem(
          key,
          JSON.stringify({ answers, startedAt: initial.startedAt })
        );
    } catch {
      // 저장 공간을 못 쓰면 화면 메모리에만 남는다.
    }
  }, [key, answers, initial.startedAt, submitted]);

  return {
    answers,
    setAnswers,
    startedAt: initial.startedAt,
    clearDraft: () => setSubmitted(true),
  };
};
