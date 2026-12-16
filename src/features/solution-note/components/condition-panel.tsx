'use client';

import { useContext } from 'react';

import { EditShellActionsContext } from '@/features/edit-shell/model/shell-actions';
import { Button } from '@/shared/components/ui';

export const CONDITION_PANEL_ID = 'condition';

/**
 * 시안 solve.html 조건해석 시트(AC-65f, 학생 유형 무관 같은 시트): "조건해석 [준비 중]" 제목 한 줄, 한 줄 설명,
 * '문제 풀이로 돌아가기' 단추. 풀이 화면(day.solve)과 백지(day.blank)가 같은 창을 쓴다.
 */
export const ConditionPanel = () => {
  const shell = useContext(EditShellActionsContext);
  return (
    <section
      aria-label="조건해석 준비 중"
      data-testid="condition-panel"
      className="gap-content-gap flex flex-col"
    >
      <h2 className="font-body1-heading text-gray-12 gap-inline-gap flex items-center">
        조건해석
        <em className="bg-orange-1 text-orange-10 rounded-pill font-caption-heading px-2 not-italic">
          준비 중
        </em>
      </h2>
      <p className="font-body2-normal text-gray-9">
        긴 문제를 한 문장씩 끊어 읽고, 조건을 하나씩 식으로 옮기는 도구예요.
      </p>
      <div>
        <Button
          variant="outlined"
          size="small"
          data-testid="condition-panel-back"
          onClick={() => shell?.closePanel(CONDITION_PANEL_ID)}
        >
          문제 풀이로 돌아가기
        </Button>
      </div>
    </section>
  );
};
