import { useState } from 'react';

import { Card } from '@/shared/components/ui/card';
import { cn } from '@/shared/lib';
import { FileText } from 'lucide-react';

import type { LevelResult } from '../model/types';

type LevelReport = NonNullable<LevelResult['report']>;

/** 시안 level.html resA 의 영역 카드 이름(name)과 강점·우선 처방 칸의 짧은 이름(short). */
const HABIT_AXES = [
  { key: 'concept', name: '개념 설명', short: '개념' },
  { key: 'finish', name: '풀이 완결', short: '완결' },
  { key: 'condition', name: '조건 읽기', short: '조건' },
  { key: 'note', name: '노트 습관', short: '노트' },
] as const;

/** 시안 `.rx-plan`: 58일 네 구간(PRD AC-83d '1~58일 처방 네 구간'). */
const PLAN_PHASES = [
  {
    period: '1–7일 · 표시',
    title: '조건에 번호 붙이기',
    body: '문제의 조건을 ①②③으로 끊고 빠진 조건 없이 옮겨요.',
    bar: 'bg-orange-9',
  },
  {
    period: '8–21일 · 변환',
    title: '말을 식으로 바꾸기',
    body: '하루 10문제에서 조건 문장과 대응하는 식을 한 줄로 남겨요.',
    bar: 'bg-odok-plan-2',
  },
  {
    period: '22–42일 · 완결',
    title: '풀이 끝 문장 쓰기',
    body: '답을 낸 뒤 왜 이 답인지 설명하고 한 번 검산해요.',
    bar: 'bg-odok-plan-3',
  },
  {
    period: '43–58일 · 실전',
    title: '시간 안에 반복하기',
    body: '주 2회 실전 세트로 같은 순서를 자동화해요.',
    bar: 'bg-odok-plan-4',
  },
] as const;

/** 서버의 문항 식별자(LEVEL-1)는 학생에게 보이지 않는다. */
const problemLabel = (name: string) =>
  name.replace(/^LEVEL-(\d+)$/, '$1번 문제');

/** 시안 h1 의 주황 줄은 한 문장짜리 짧은 진단이다. 서버 요약이 길면 등급 목표 문장을 쓴다. */
const HEADLINE_MAX = 30;

const GRADE_SCORE: Record<string, number> = {
  'A+': 100,
  A: 92,
  'A-': 85,
  'B+': 78,
  B: 70,
  'B-': 63,
  'C+': 55,
  C: 45,
  'C-': 38,
  'D+': 30,
  D: 20,
  'D-': 10,
};

/** 시안 `radar()` 좌표: 중심 100, 반지름 70, 이름표는 반지름의 128% 자리라 꼭짓점 밖에 놓인다. */
const radarPoint = (axis: number, percent: number) => {
  const angle = -Math.PI / 2 + (axis * Math.PI) / 2;
  return [
    Math.round((100 + (Math.cos(angle) * 70 * percent) / 100) * 10) / 10,
    Math.round((100 + (Math.sin(angle) * 70 * percent) / 100) * 10) / 10,
  ] as const;
};

const radarShape = (percents: readonly number[]) =>
  percents.map((percent, axis) => radarPoint(axis, percent).join()).join(' ');

const RADAR_LABELS = ['개념 설명', '풀이 끝까지', '조건해석', '노트 습관'];

const HabitRadar = ({ habits }: { habits: LevelReport['habits'] }) => {
  const scores = HABIT_AXES.map(({ key }) => {
    const grade = habits?.find((habit) => habit.key === key)?.grade;
    return grade ? GRADE_SCORE[grade] : undefined;
  });
  const hasScores = scores.every(
    (score): score is number => typeof score === 'number'
  );

  return (
    <div className="flex min-h-56 items-center justify-center">
      <svg
        aria-label={
          hasScores
            ? '네 가지 풀이 습관 레이더 차트'
            : '네 가지 풀이 습관 레이더 차트, 선생님 확인 중'
        }
        className="text-gray-4 h-auto w-full max-w-57.5"
        data-testid="level-result-radar"
        role="img"
        viewBox="-34 -4 268 208"
      >
        {[25, 50, 75, 100].map((level) => (
          <polygon
            key={level}
            fill="none"
            points={radarShape([level, level, level, level])}
            stroke="currentColor"
          />
        ))}
        {hasScores ? (
          <polygon
            className="fill-orange-2 stroke-orange-9"
            data-testid="level-result-radar-values"
            points={radarShape(scores)}
            strokeWidth="2.5"
          />
        ) : null}
        {RADAR_LABELS.map((label, axis) => {
          const [x, y] = radarPoint(axis, 128);
          return (
            <text
              key={label}
              className="fill-gray-9 font-caption-heading"
              textAnchor="middle"
              x={x}
              y={y + 4}
            >
              {label}
            </text>
          );
        })}
        {!hasScores ? (
          <text
            className="fill-gray-7 font-caption-normal"
            textAnchor="middle"
            x="100"
            y="104"
          >
            확인 중
          </text>
        ) : null}
      </svg>
    </div>
  );
};

export const LevelResultHeading = ({
  name,
  summary,
  expectedGrade,
  targetGrade,
}: {
  name?: string | null;
  summary?: string | null;
  expectedGrade?: number | null;
  targetGrade?: number | null;
}) => {
  const given = name?.trim();
  const last = given?.charCodeAt(given.length - 1) ?? 0;
  const hasFinalConsonant =
    last >= 0xac00 && last <= 0xd7a3 && (last - 0xac00) % 28 !== 0;
  const lead = given
    ? `${given}${hasFinalConsonant ? '은' : '는'} 지금`
    : '지금은';
  const short = summary?.trim();
  const fallback =
    expectedGrade && targetGrade
      ? `${expectedGrade}등급, 58일 뒤 ${targetGrade}등급을 노려요`
      : '선생님과 다음 목표를 정해요';
  return (
    <h1 className="text-odok-level-title font-odok-heavy tracking-odok-level-title text-text-main leading-11 break-keep">
      {lead}
      <br />
      <span className="text-orange-9">
        {short && short.length <= HEADLINE_MAX ? short : fallback}
      </span>
    </h1>
  );
};

/** 이보다 좁은 원본은 칸을 채우면 뭉개진 빈 칸이 된다. */
const PHOTO_MIN_WIDTH = 200;

const Empty = () => <span aria-hidden="true">&mdash;</span>;

const KpiCell = ({
  label,
  value,
  accent,
}: {
  label: string;
  value: string | null;
  accent?: boolean;
}) => (
  <div className="border-line-line1 rounded-card flex flex-col gap-2 border bg-white p-3.5">
    <span className="font-caption-heading text-gray-9">{label}</span>
    <strong
      aria-label={value ? undefined : '선생님 확인 중'}
      className={cn(
        'font-headline1-heading',
        accent ? 'text-orange-9' : 'text-text-main'
      )}
    >
      {value ?? <Empty />}
    </strong>
  </div>
);

export const LevelResultReport = ({
  report,
  hasHandwriting,
  summary,
}: {
  report: LevelReport;
  hasHandwriting: boolean;
  summary?: string | null;
}) => {
  // 아주 작은 사진과 못 불러온 사진은 큰 칸을 차지하지 않고 근거 글 위 낮은 띠로 둔다.
  const [photo, setPhoto] = useState<{
    url: string;
    state: 'small' | 'failed';
  } | null>(null);
  const imageUrl = report.handwritingImageUrl;
  const photoState = photo && photo.url === imageUrl ? photo.state : null;
  const habitByKey = new Map(
    (report.habits ?? []).map((habit) => [habit.key, habit])
  );
  const ranked = HABIT_AXES.map((axis) => {
    const grade = habitByKey.get(axis.key)?.grade;
    return grade ? { ...axis, grade, score: GRADE_SCORE[grade] ?? 0 } : null;
  })
    .filter((item) => item !== null)
    .sort((a, b) => b.score - a.score);
  const habitLabel = (item: (typeof ranked)[number] | undefined) =>
    item ? `${item.grade} ${item.short}` : null;
  // 짧은 요약은 큰 제목이 보여 준다. 긴 AI 요약은 근거 칸 맨 앞에 전문을 둔다.
  const overview = summary?.trim();
  const points = [
    ...(overview && overview.length > HEADLINE_MAX
      ? [{ title: '', body: overview }]
      : []),
    ...report.sections.map((section) => ({
      title: problemLabel(section.name),
      body: section.comment,
    })),
  ];
  const reference = [
    `참고 점수 ${report.totalScore}점`,
    typeof report.confidence === 'number'
      ? `AI 신뢰도 ${report.confidence}%`
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <section
      aria-label="AI 평가 결과"
      className="gap-section-gap grid"
    >
      <div
        aria-label="등급 및 처방 요약"
        className="shell:grid-cols-4 grid grid-cols-2 gap-2.5"
        role="group"
      >
        <KpiCell
          label="현재 위치"
          value={report.expectedGrade ? `${report.expectedGrade}등급` : null}
        />
        <KpiCell
          label="58일 목표"
          value={report.targetGrade ? `${report.targetGrade}등급` : null}
          accent
        />
        <KpiCell
          label="강점"
          value={habitLabel(ranked[0])}
        />
        <KpiCell
          label="우선 처방"
          value={habitLabel(ranked.length > 1 ? ranked.at(-1) : undefined)}
        />
      </div>

      <div className="gap-content-gap @container flex flex-col">
        <h2 className="font-headline2-heading text-text-main">영역별 진단</h2>
        {/* 화면 폭이 아니라 이 칸의 폭으로 나눈다. 1024 는 옆 칸 두 개를 뺀 본문이 488px 뿐이다. */}
        <div className="grid items-center gap-4 @3xl:grid-cols-[minmax(0,1fr)_14rem]">
          <div className="@container flex min-w-0 flex-col gap-3">
            <ul className="flex flex-col gap-2.5">
              {HABIT_AXES.flatMap((axis) => {
                const item = ranked.find((row) => row.key === axis.key);
                return item ? [item] : [];
              }).map((item) => (
                <li
                  key={item.key}
                  data-testid="level-result-gauge-row"
                  className="font-caption-heading text-text-main grid grid-cols-[7.25rem_minmax(0,1fr)_2.375rem] items-center gap-2"
                >
                  <span className="truncate">{item.name}</span>
                  <progress
                    value={item.score}
                    max={100}
                    aria-label={`${item.name} ${item.score}점`}
                    className="[&::-webkit-progress-value]:bg-orange-9 [&::-moz-progress-bar]:bg-orange-9 [&::-webkit-progress-bar]:bg-gray-3 h-2.5 w-full overflow-hidden rounded-full [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-value]:rounded-full"
                  />
                  <span className="text-right">{item.score}</span>
                </li>
              ))}
            </ul>
            <div className="grid grid-cols-2 gap-2.5 @lg:grid-cols-4">
              {HABIT_AXES.map(({ key, name }) => {
                const habit = habitByKey.get(key);
                return (
                  <div
                    key={key}
                    data-testid="level-result-habit-card"
                    className="border-line-line1 rounded-card flex flex-col gap-1.5 border bg-white p-3"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <h3 className="font-caption-heading text-text-main">
                        {name}
                      </h3>
                      <strong
                        aria-label={habit ? undefined : '선생님 확인 중'}
                        className="font-headline2-heading text-text-main"
                      >
                        {habit ? habit.grade : <Empty />}
                      </strong>
                    </div>
                    <p className="font-caption-normal text-gray-10 break-keep">
                      {habit?.comment ?? '선생님 확인 뒤 알려 드려요'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
          <HabitRadar habits={report.habits} />
        </div>
      </div>

      <div className="gap-content-gap flex flex-col">
        <h2 className="font-headline2-heading text-text-main">
          AI가 내 풀이에서 찾은 근거
        </h2>
        <div
          className={cn(
            'border-line-line1 rounded-card grid overflow-hidden border bg-white',
            !photoState && 'shell:grid-cols-[1.3fr_1fr]'
          )}
        >
          {imageUrl && photoState === 'failed' ? (
            <p
              className="bg-gray-1 font-caption-normal text-gray-9 p-card-pad text-center"
              data-testid="level-result-handwriting-failed"
            >
              올린 필기 사진을 불러오지 못했어요.
            </p>
          ) : imageUrl ? (
            // 시안 .seen2 .im: 칸을 사진이 채운다(1280 부터 200px, 그 아래 250px 이상).
            // 1024~1279 는 옆 글 칸이 좁아 근거가 길어지면 사진이 세로 조각이 되므로 250px 로 두고 늘리지 않는다.
            <div
              className={cn(
                'bg-gray-1 relative overflow-hidden',
                photoState
                  ? 'flex justify-center'
                  : 'shell:max-xl:h-62.5 shell:max-xl:self-start min-h-62.5 xl:min-h-50'
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- 필기 이미지는 서버 presigned URL이라 호스트가 동적이다. */}
              <img
                alt="레벨 테스트에 올린 필기"
                className={
                  photoState
                    ? 'max-h-50 max-w-full object-contain'
                    : 'absolute inset-0 size-full object-cover object-left-top'
                }
                data-testid="level-result-handwriting-image"
                onError={() => setPhoto({ url: imageUrl, state: 'failed' })}
                onLoad={(event) => {
                  const { naturalWidth } = event.currentTarget;
                  if (naturalWidth > 0 && naturalWidth < PHOTO_MIN_WIDTH)
                    setPhoto({ url: imageUrl, state: 'small' });
                }}
                src={imageUrl}
              />
            </div>
          ) : (
            <div
              className="bg-gray-1 gap-content-gap p-card-pad flex min-h-56 flex-col items-center justify-center text-center"
              data-testid="level-result-handwriting-empty"
            >
              <FileText
                aria-hidden="true"
                className="text-gray-7"
                size={32}
              />
              <p className="font-body2-heading text-text-main">
                {hasHandwriting
                  ? '올린 필기를 선생님이 보고 있어요'
                  : '선생님이 풀이를 확인하고 있어요'}
              </p>
              <p className="font-caption-normal text-gray-9">
                선생님 확인 뒤 풀이 피드백을 알려 드려요.
              </p>
            </div>
          )}
          <div
            className={cn(
              'border-line-line1 p-card-pad gap-grid-gap flex flex-col justify-center border-t',
              !photoState && 'shell:border-t-0 shell:border-l'
            )}
          >
            {points.length > 0 ? (
              <ul className="gap-content-gap pl-card-pad flex list-disc flex-col">
                {points.map((point) => (
                  <li
                    key={`${point.title}-${point.body}`}
                    className="font-body2-normal text-text-main"
                  >
                    {point.title && <b className="block">{point.title}</b>}
                    {point.body}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="font-body2-normal text-gray-9">
                선생님 확인 뒤 풀이 피드백을 알려 드려요.
              </p>
            )}
            <p className="font-caption-normal text-gray-9">
              {report.disclaimer}
            </p>
            <p className="font-caption-normal text-gray-9">{reference}</p>
          </div>
        </div>
      </div>

      <div className="gap-content-gap @container flex flex-col">
        <h2 className="font-headline2-heading text-text-main">
          58일 처방 타임라인
        </h2>
        <p className="font-caption-normal text-gray-9">
          누구에게나 같은 기본 일정이에요.
        </p>
        {/* 시안 .rx-plan: 한 테두리 안에 네 칸이 붙는다. 열 수는 칸 폭으로 정한다(추가 기록 282). */}
        <ol
          data-testid="level-result-plan"
          className="border-gray-3 grid grid-cols-2 overflow-hidden rounded-2xl border bg-white @xl:grid-cols-4"
        >
          {PLAN_PHASES.map((phase) => (
            <li
              key={phase.period}
              data-testid="level-result-plan-phase"
              className="border-gray-3 min-h-29 border-l nth-[-n+2]:border-t-0 nth-[2n+1]:border-l-0 nth-[n+3]:border-t @xl:nth-[3]:border-l @xl:nth-[n+3]:border-t-0"
            >
              <span
                aria-hidden="true"
                className={cn('block h-1.25', phase.bar)}
              />
              <div className="flex flex-col gap-1 px-3 pt-2.5 pb-3.5">
                <small className="font-caption-heading text-orange-9">
                  {phase.period}
                </small>
                <b className="font-label-heading text-text-main">
                  {phase.title}
                </b>
                <p className="font-caption-normal text-gray-10 break-keep">
                  {phase.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <Card
        className="bg-white"
        data-testid="level-result-teacher"
      >
        <Card.Content className="gap-grid-gap flex items-center">
          <span className="bg-orange-9 text-gray-white font-body1-heading flex size-10 shrink-0 items-center justify-center rounded-full">
            선
          </span>
          <div>
            <p className="font-body1-heading text-text-main">
              선생님이 결과를 확인하고 있어요
            </p>
            <p className="font-caption-normal text-gray-9">
              최종 학습 안내는 선생님 확인 뒤 알려 드려요.
            </p>
          </div>
        </Card.Content>
      </Card>
    </section>
  );
};
