'use client';

import { useState } from 'react';

import type { BlockInput } from '@/features/schedule/api/schedule-api';
import {
  BLOCK_KINDS,
  type BlockKind,
} from '@/features/schedule/api/schedule-api';
import {
  type DistRow,
  KIND_LABEL,
  hoursLabel,
} from '@/features/schedule/model/time-axis';
import { Button } from '@/shared/components/ui/button';

type DayOption = { key: string; label: string };

type Props = {
  dayOptions: DayOption[];
  totals: DistRow[];
  pending: boolean;
  onCreate: (input: BlockInput, onSaved: () => void) => void;
};

const SELECT_CLASS =
  'border-line-line1 font-body2-normal h-11 w-full min-w-0 rounded-lg border bg-white px-3';
/** 시안 `.dist .b` 막대 눈금 폭: 일곱 시간을 꽉 찬 칸으로 보고, 넘으면 가장 큰 값으로 맞춘다. */
const SCALE_MIN_MIN = 7 * 60;
const HOUR_CHOICES = Array.from({ length: 18 }, (_, index) => 6 + index);

const pad = (value: number) => String(value).padStart(2, '0');

/** 시안 plan.html 오른쪽 칸: 내 할 일 등록 + 이번 주 배분. */
export const ScheduleSidePanel = ({
  dayOptions,
  totals,
  pending,
  onCreate,
}: Props) => {
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<BlockKind>('CONCEPT_NOTE');
  const [dayKey, setDayKey] = useState(dayOptions[0]?.key ?? '');
  const [hour, setHour] = useState(18);
  const selectedDay = dayOptions.some((option) => option.key === dayKey)
    ? dayKey
    : (dayOptions[0]?.key ?? '');
  const scale = Math.max(
    SCALE_MIN_MIN,
    ...totals.flatMap((row) => [row.planned, row.actual])
  );

  const submit = () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    onCreate(
      {
        date: selectedDay,
        startMin: hour * 60,
        endMin: (hour + 1) * 60,
        track: 'SELF',
        kind,
        title: trimmed,
        todoId: null,
        treeNodeId: null,
      },
      () => setTitle('')
    );
  };

  return (
    <aside
      data-testid="schedule-side-panel"
      className="gap-content-gap grid min-w-0"
    >
      <div
        className="border-line-line1 rounded-card min-w-0 border bg-white p-4"
        data-testid="schedule-register"
      >
        <h3 className="font-body1-heading text-gray-12 mb-2.5 flex items-baseline gap-2">
          내 할 일 등록
          <small className="font-caption-normal text-gray-8">
            시간표에 바로 들어가요
          </small>
        </h3>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
          <input
            aria-label="할 일"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="예: 수학 오답 3문제"
            className="border-line-line1 font-body2-normal h-11 w-full min-w-0 rounded-lg border bg-white px-3"
          />
          <div
            role="group"
            aria-label="종류"
            className="flex min-w-0 flex-wrap gap-1.5"
          >
            {BLOCK_KINDS.map((key) => (
              <button
                key={key}
                type="button"
                data-testid={`kind-chip-${key}`}
                aria-pressed={kind === key}
                onClick={() => setKind(key)}
                className={`font-caption-heading h-9 rounded-full border px-3 ${
                  kind === key
                    ? 'border-gray-12 bg-gray-12 text-white'
                    : 'border-line-line1 text-gray-12 bg-white'
                }`}
              >
                {KIND_LABEL[key]}
              </button>
            ))}
          </div>
          <div className="grid min-w-0 grid-cols-[repeat(2,minmax(0,1fr))] gap-2">
            <select
              aria-label="요일"
              value={selectedDay}
              onChange={(event) => setDayKey(event.target.value)}
              className={SELECT_CLASS}
            >
              {dayOptions.map((option) => (
                <option
                  key={option.key}
                  value={option.key}
                >
                  {option.label}
                </option>
              ))}
            </select>
            <select
              aria-label="시간"
              value={hour}
              onChange={(event) => setHour(Number(event.target.value))}
              className={SELECT_CLASS}
            >
              {HOUR_CHOICES.map((value) => (
                <option
                  key={value}
                  value={value}
                >
                  {pad(value)}:00 ~ {pad(value + 1)}:00
                </option>
              ))}
            </select>
          </div>
          <Button
            type="button"
            className="h-11 w-full min-w-0 justify-center"
            onClick={submit}
            disabled={pending || title.trim() === ''}
          >
            시간표에 넣기
          </Button>
        </div>
      </div>

      <div
        className="border-line-line1 rounded-card min-w-0 border bg-white p-4"
        data-testid="schedule-distribution"
      >
        <h3 className="font-body1-heading text-gray-12 mb-2.5 flex items-baseline gap-2">
          이번 주 배분
          <small className="font-caption-normal text-gray-8">
            계획 대비 한 시간
          </small>
        </h3>
        <div className="grid gap-2">
          {totals.map((row) => (
            <div
              key={row.key}
              data-testid={`dist-${row.key}`}
              className="font-caption-heading grid grid-cols-[72px_minmax(0,1fr)_80px] items-center gap-2"
            >
              <span>{row.label}</span>
              <span className="bg-gray-3 relative block h-2.5 overflow-hidden rounded-full">
                <i
                  className="bg-orange-9 absolute inset-y-0 left-0 rounded-full"
                  style={{ width: `${(row.actual / scale) * 100}%` }}
                />
                <u
                  className="bg-gray-12 absolute inset-y-0 w-0.5 no-underline"
                  style={{ left: `${(row.planned / scale) * 100}%` }}
                />
              </span>
              <em className="text-gray-11 text-right not-italic tabular-nums">
                {hoursLabel(row.actual)}/{hoursLabel(row.planned)}시간
              </em>
            </div>
          ))}
        </div>
        <p className="font-caption-normal text-gray-8 mt-2">
          검은 눈금 = 내가 정한 시간, 주황 = 실제로 한 시간
        </p>
      </div>
    </aside>
  );
};
