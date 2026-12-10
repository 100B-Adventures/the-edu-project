'use client';

import { useEffect, useState } from 'react';

import { Button } from '@/shared/components/ui/button';

import { type LevelTestRow, backendExtras } from '../api/backend-extras';

/** 07/02 · 4등급 예상 같은 한 줄. 결과가 아직 없으면 상태만 보인다. */
export const pastLevelTestLabel = (row: LevelTestRow): string => {
  const date = row.takenAt.slice(5, 10).replace('-', '/');
  const grade =
    row.expectedGrade !== null ? `${row.expectedGrade}등급 예상` : null;
  const state = row.ready ? grade : '선생님 확인 중';
  return [date, state].filter(Boolean).join(' · ');
};

/**
 * FDD LV13(3.1.9 level.html:431 지난 레벨 테스트): 로그인한 학생의 지난 기록. 목록 API 가 없거나 비어 있으면 아무것도 그리지 않는다.
 */
export const PastLevelTests = ({
  onOpen,
}: {
  onOpen: (testId: number) => void;
}) => {
  const [rows, setRows] = useState<LevelTestRow[]>([]);
  useEffect(() => {
    let active = true;
    void backendExtras.myLevelTests().then((next) => {
      if (active) setRows(next);
    });
    return () => {
      active = false;
    };
  }, []);
  if (rows.length === 0) return null;
  return (
    <section
      aria-label="지난 레벨 테스트"
      data-testid="past-level-tests"
      className="gap-content-gap flex flex-col"
    >
      <h3 className="font-body1-heading text-text-main">지난 레벨 테스트</h3>
      <ul className="gap-inline-gap flex flex-col">
        {rows.map((row) => (
          <li key={row.id}>
            <Button
              type="button"
              variant="outlined"
              disabled={!row.ready}
              onClick={() => onOpen(row.id)}
              className="w-full justify-start"
            >
              {pastLevelTestLabel(row)}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
};
