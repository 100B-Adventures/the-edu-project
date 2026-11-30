'use client';

import { useState } from 'react';

import type { DeclarationKind } from '../model/types';
import { DeclarationComposer } from './declaration/declaration-composer';
import { DeclarationList } from './declaration/declaration-list';
import { DeclarationTabs } from './declaration/declaration-tabs';
import { Slice3Page } from './slice3-layout';

/** 자기선언: 왼쪽 목록 + 오른쪽 올리기 카드 2단(시안 declare.html). 조립만 한다. */
export const DeclarationPage = () => {
  const [kind, setKind] = useState<DeclarationKind>('RESOLVE');
  const [refreshKey, setRefreshKey] = useState(0);
  const join = (next?: DeclarationKind | null) => {
    if (next) setKind(next);
    const field = document.getElementById('declaration-body');
    field?.scrollIntoView?.({ block: 'center' });
    field?.focus();
  };

  return (
    <Slice3Page
      width="wide"
      asideRatio="declare"
      hero={<DeclarationTabs />}
      aside={
        <DeclarationComposer
          kind={kind}
          onKindChange={setKind}
          onChanged={() => setRefreshKey((key) => key + 1)}
        />
      }
    >
      <section
        aria-label="자기선언 목록"
        data-testid="declare-list"
        className="min-w-0"
      >
        <DeclarationList
          refreshKey={refreshKey}
          onJoin={join}
        />
      </section>
    </Slice3Page>
  );
};
