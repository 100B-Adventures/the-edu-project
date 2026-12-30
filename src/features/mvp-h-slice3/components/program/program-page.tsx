'use client';

import { useCallback, useEffect, useState } from 'react';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib';

import { slice3Repository } from '../../api/slice3.repository';
import { useSlice3Resource } from '../../hooks/use-slice3-resource';
import { Slice3Page } from '../slice3-layout';
import { ProgramDayCard } from './program-day-card';
import { ProgramGrowth } from './program-growth';
import { ProgramHero } from './program-hero';
import { ProgramPath } from './program-path';
import { ProgramTodayStatus } from './program-today-status';

type MobileTab = 'path' | 'grow';

const TABS: Array<{ key: MobileTab; label: string }> = [
  { key: 'path', label: '커리큘럼 길' },
  { key: 'grow', label: '58일 성장' },
];

/** 58일 진행(p58.plan). 2단 틀: 왼쪽 길 · 오른쪽 360 (오늘 과제 현황 · 선택한 날 카드 · 58일 성장). */
export const ProgramPathPage = () => {
  const loadProgram = useCallback(() => slice3Repository.program(), []);
  const loadDays = useCallback(() => slice3Repository.programDays(), []);
  const program = useSlice3Resource(loadProgram);
  const days = useSlice3Resource(loadDays);
  const [couponError, setCouponError] = useState('');
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [tab, setTab] = useState<MobileTab>('path');

  const list = days.data ?? [];
  const current = program.data?.currentDay ?? 0;
  const activeDay =
    selectedDay ??
    (list.some((day) => day.dayNo === current)
      ? current
      : (list[0]?.dayNo ?? null));
  const selected = list.find((day) => day.dayNo === activeDay);
  const today = list.find((day) => day.dayNo === current);
  const loading = program.loading || days.loading;
  const failed = Boolean(program.error || days.error);

  useEffect(() => {
    if (tab === 'grow') setSheetOpen(false);
  }, [tab]);

  const handleCouponUse = async (forDate: string | null) => {
    const coupon = program.data?.coupons[0];
    if (!coupon || !forDate) {
      setCouponError('사용할 수 있는 쿠폰이나 날짜가 없어요.');
      return;
    }
    setCouponError('');
    try {
      await slice3Repository.useBufferCoupon(coupon.id, forDate);
      await Promise.all([program.reload(), days.reload()]);
    } catch {
      setCouponError(
        '버퍼 쿠폰을 사용하지 못했어요. 남은 쿠폰과 진행일을 확인해 주세요.'
      );
      await Promise.all([program.reload(), days.reload()]);
    }
  };

  return (
    <Slice3Page
      width="path"
      asideRatio="aside-360"
      heroSpansGrid
      hero={
        <ProgramHero
          program={failed ? null : program.data}
          days={list}
          // 진행 중인 프로그램이 없다고 답이 왔으면 날 목록을 기다리는 중이라고 말하지 않는다(M33).
          loading={loading && !program.error}
        />
      }
      aside={
        <aside
          aria-label="오늘 과제와 성장"
          data-testid="p58-today-panel"
          className="gap-block-gap flex flex-col"
        >
          {couponError && (
            <section
              role="alert"
              data-testid="p58-coupon-error"
              className="border-system-warning rounded-card p-card-pad border bg-white"
            >
              <h3 className="font-body2-heading text-text-main">
                쿠폰을 쓰지 못했어요
              </h3>
              <p className="font-caption-normal text-gray-9">{couponError}</p>
            </section>
          )}
          <ProgramTodayStatus today={today} />
          {selected && program.data && (
            <ProgramDayCard
              day={selected}
              program={program.data}
              sheetOpen={sheetOpen}
              onClose={() => setSheetOpen(false)}
              onCouponUse={(date) => void handleCouponUse(date)}
            />
          )}
          <ProgramGrowth
            program={program.data}
            days={list}
            visibleOnMobile={tab === 'grow'}
          />
        </aside>
      }
    >
      <div
        role="tablist"
        aria-label="58일 진행 보기"
        data-testid="p58-tabs"
        className="border-gray-3 bg-gray-1 rounded-card shell:hidden flex gap-1 border p-1"
      >
        {TABS.map((item) => (
          <Button
            key={item.key}
            variant="unstyled"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
            className={cn(
              'font-body2-heading rounded-card min-h-control-sm flex-1',
              tab === item.key ? 'bg-text-main text-gray-white' : 'text-gray-9'
            )}
          >
            {item.label}
          </Button>
        ))}
      </div>
      <div className={cn(tab === 'grow' && 'max-shell:hidden')}>
        <ProgramPath
          program={program.data}
          days={list}
          selectedDay={activeDay}
          onSelect={(dayNo) => {
            setSelectedDay(dayNo);
            setSheetOpen(true);
          }}
          loading={loading}
          failed={failed}
        />
      </div>
    </Slice3Page>
  );
};
