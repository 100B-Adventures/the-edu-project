import {
  FileText,
  Lightbulb,
  PenLine,
  Search,
} from 'lucide-react';

import { Card } from '@/shared/components/ui/card';

import type { LevelResult } from '../model/types';

type LevelReport = NonNullable<LevelResult['report']>;

const SUMMARY_ITEMS = ['지금 예상 등급', '58일 목표', 'AI 신뢰도'] as const;

const HABIT_AXES = [
  { name: '개념 설명', Icon: Lightbulb },
  { name: '풀이 끝까지', Icon: PenLine },
  { name: '조건해석', Icon: Search },
  { name: '노트 습관', Icon: FileText },
] as const;

const EmptyHabitRadar = () => (
  <div className="flex min-h-56 items-center justify-center">
    <svg
      aria-label="네 가지 풀이 습관 레이더 차트, 선생님 확인 중"
      className="text-gray-4 h-auto w-full max-w-56"
      data-testid="level-result-radar"
      role="img"
      viewBox="0 0 240 220"
    >
      {[32, 52, 72, 92].map((radius) => (
        <polygon
          key={radius}
          fill="none"
          points={`120,${110 - radius} ${120 + radius},110 120,${110 + radius} ${120 - radius},110`}
          stroke="currentColor"
        />
      ))}
      <line
        x1="120"
        x2="120"
        y1="18"
        y2="202"
        stroke="currentColor"
      />
      <line
        x1="28"
        x2="212"
        y1="110"
        y2="110"
        stroke="currentColor"
      />
      <text
        className="fill-gray-9 font-caption-heading"
        textAnchor="middle"
        x="120"
        y="16"
      >
        개념 설명
      </text>
      <text
        className="fill-gray-9 font-caption-heading"
        textAnchor="end"
        x="234"
        y="114"
      >
        풀이 끝까지
      </text>
      <text
        className="fill-gray-9 font-caption-heading"
        textAnchor="middle"
        x="120"
        y="218"
      >
        조건해석
      </text>
      <text
        className="fill-gray-9 font-caption-heading"
        textAnchor="start"
        x="6"
        y="114"
      >
        노트 습관
      </text>
      <text
        className="fill-gray-7 font-caption-normal"
        textAnchor="middle"
        x="120"
        y="115"
      >
        확인 중
      </text>
    </svg>
  </div>
);

export const LevelResultHeading = () => (
  <h1 className="font-display-2 text-text-main">
    AI 평가가 끝났어요,
    <br />
    <span className="text-orange-10">선생님과 다음 목표를 정해요</span>
  </h1>
);

export const LevelResultReport = ({
  report,
  hasHandwriting,
}: {
  report: LevelReport;
  hasHandwriting: boolean;
}) => {
  const sectionByName = new Map(
    report.sections.map((section) => [section.name, section])
  );
  const analysisPoints = Array.from(
    new Set(report.sections.map((section) => section.comment).filter(Boolean))
  ).slice(0, 3);

  return (
    <section
      aria-label="AI 평가 결과"
      className="gap-section-gap grid"
    >
      <div className="gap-section-gap grid items-center md:grid-cols-3">
        <div
          aria-label={`참고 점수 ${report.totalScore}점`}
          className="border-orange-10 border-l-orange-2 bg-orange-1 mx-auto flex size-40 flex-col items-center justify-center rounded-full border-8 text-center"
        >
          <strong className="font-headline1-heading text-text-main">
            {report.totalScore}점
          </strong>
          <span className="font-caption-heading text-gray-9">참고 점수</span>
        </div>

        <Card className="md:col-span-2">
          <Card.Content
            aria-label="등급 및 신뢰도"
            className="grid grid-cols-3 p-0"
            role="group"
          >
            {SUMMARY_ITEMS.map((label) => (
              <div
                key={label}
                className="border-line-line1 gap-content-gap flex min-h-row-min flex-col items-center justify-center border-r p-card-pad text-center last:border-r-0"
              >
                <span className="font-caption-heading text-gray-9">{label}</span>
                <strong
                  aria-label="선생님 확인 중"
                  className="font-body1-heading text-gray-7"
                >
                  <span aria-hidden="true">&mdash;</span>
                </strong>
              </div>
            ))}
          </Card.Content>
        </Card>
      </div>

      <div className="gap-content-gap flex flex-col">
        <h2 className="font-headline2-heading text-text-main">
          4가지 풀이 습관 진단
        </h2>
        <div className="gap-section-gap grid lg:grid-cols-3">
          <div className="gap-grid-gap grid md:grid-cols-2 lg:col-span-2">
            {HABIT_AXES.map(({ name, Icon }) => {
              const section = sectionByName.get(name);
              return (
                <Card
                  key={name}
                  data-testid="level-result-habit-card"
                >
                  <Card.Content className="gap-grid-gap flex items-start">
                    <span className="bg-orange-1 text-orange-10 flex size-10 shrink-0 items-center justify-center rounded-full">
                      <Icon
                        aria-hidden="true"
                        size={18}
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="gap-content-gap flex items-center justify-between">
                        <h3 className="font-body1-heading text-text-main">
                          {name}
                        </h3>
                        <strong
                          aria-label={section ? undefined : '선생님 확인 중'}
                          className="font-body1-heading text-gray-7"
                        >
                          {section ? (
                            `${section.score}점`
                          ) : (
                            <span aria-hidden="true">&mdash;</span>
                          )}
                        </strong>
                      </div>
                      <p className="font-caption-normal text-gray-9">
                        {section?.comment ?? '선생님 확인 뒤 알려 드려요'}
                      </p>
                    </div>
                  </Card.Content>
                </Card>
              );
            })}
          </div>
          <EmptyHabitRadar />
        </div>
      </div>

      <div className="gap-content-gap flex flex-col">
        <h2 className="font-headline2-heading text-text-main">
          AI가 본 내 풀이
        </h2>
        <Card className="overflow-hidden">
          <Card.Content className="grid p-0 md:grid-cols-2">
            <div
              className="bg-gray-1 gap-content-gap flex min-h-56 flex-col items-center justify-center p-card-pad text-center"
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
            <div className="gap-grid-gap flex flex-col justify-center p-card-pad">
              {analysisPoints.length > 0 ? (
                <ul className="gap-content-gap flex list-disc flex-col pl-card-pad">
                  {analysisPoints.map((point) => (
                    <li
                      key={point}
                      className="font-body2-normal text-text-main"
                    >
                      {point}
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
            </div>
          </Card.Content>
        </Card>
      </div>

      <Card className="bg-orange-1">
        <Card.Content className="gap-grid-gap flex items-center">
          <span className="bg-orange-10 text-gray-white font-body1-heading flex size-10 shrink-0 items-center justify-center rounded-full">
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
