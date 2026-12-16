'use client';

import { useContext } from 'react';

import { Button } from '@/shared/components/ui/button';

import { EditShellActionsContext } from '../model/shell-actions';

/**
 * 조건해석 준비 중 시트(시안 3.1.9 solve.html `.csoon`, AC-65f · AC-86c).
 * 제목 줄 '조건해석 [준비 중]' + 한 문장 + '문제 풀이로 돌아가기'. 알림을 약속하는 문구는 없다.
 * 누르면 시트만 닫히고 풀이 화면은 그대로다(시안 #csx).
 */
export const ConditionSoonSheet = () => {
  const shell = useContext(EditShellActionsContext);
  return (
    <section
      data-condition-card
      data-testid="condition-soon-sheet"
      aria-label="조건해석 준비 중"
      className="gap-content-gap flex flex-col"
    >
      <h2 className="font-body1-heading text-gray-12 flex items-center gap-2">
        조건해석
        <em className="bg-orange-1 text-orange-10 font-caption-heading rounded-button px-2 py-0.5 not-italic">
          준비 중
        </em>
      </h2>
      <p className="font-body2-normal text-gray-9">
        긴 문제를 한 문장씩 끊어 읽고, 조건을 하나씩 식으로 옮기는 도구예요.
      </p>
      <Button
        type="button"
        data-testid="condition-soon-back"
        className="w-full"
        onClick={() => shell?.closePanel('condition')}
      >
        문제 풀이로 돌아가기
      </Button>
    </section>
  );
};
