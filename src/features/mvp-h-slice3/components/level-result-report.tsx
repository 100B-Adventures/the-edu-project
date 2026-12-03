import { Card } from '@/shared/components/ui/card';

import type { LevelResult } from '../model/types';

type LevelReport = NonNullable<LevelResult['report']>;

export const LevelResultReport = ({ report }: { report: LevelReport }) => {
  const diagnostics = [
    ...report.sections.map((section) => ({
      name: section.name,
      value: `${section.score}점`,
      comment: section.comment,
    })),
    {
      name: '풀이 습관',
      value: '참고',
      comment: report.styleComment,
    },
  ].slice(0, 4);

  return (
    <section
      aria-label="AI 평가 결과"
      className="gap-block-gap grid"
    >
      <div className="gap-section-gap grid items-center md:grid-cols-3">
        <div className="border-orange-10 border-l-orange-2 bg-orange-1 mx-auto flex size-40 flex-col items-center justify-center rounded-full border-8 text-center">
          <strong className="font-headline1-heading text-text-main">
            {report.totalScore}점
          </strong>
          <span className="font-caption-heading text-gray-9">참고 점수</span>
        </div>

        <Card className="md:col-span-2">
          <Card.Content className="grid grid-cols-3 p-0">
            {report.gauge.map((item) => (
              <div
                key={item.name}
                className="border-line-line1 gap-content-gap flex min-h-row-min flex-col items-center justify-center border-r p-card-pad text-center last:border-r-0"
              >
                <span className="font-caption-heading text-gray-9">
                  {item.name}
                </span>
                <strong className="font-headline2-heading text-text-main">
                  {item.score}점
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
        <div className="gap-grid-gap grid md:grid-cols-2">
          {diagnostics.map((diagnostic, index) => (
            <Card key={`${diagnostic.name}-${index}`}>
              <Card.Content className="gap-grid-gap flex items-start">
                <span className="bg-orange-1 text-orange-10 font-caption-heading flex size-10 shrink-0 items-center justify-center rounded-full">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="gap-content-gap flex items-center justify-between">
                    <h3 className="font-body1-heading text-text-main">
                      {diagnostic.name}
                    </h3>
                    <strong className="font-body1-heading text-orange-10">
                      {diagnostic.value}
                    </strong>
                  </div>
                  <p className="font-caption-normal text-gray-9">
                    {diagnostic.comment}
                  </p>
                </div>
              </Card.Content>
            </Card>
          ))}
        </div>
      </div>

      <Card>
        <Card.Header>
          <div>
            <Card.Title>AI가 본 내 풀이</Card.Title>
            <Card.Description>{report.styleComment}</Card.Description>
          </div>
        </Card.Header>
        <Card.Content>
          <p className="font-caption-normal text-gray-9">
            {report.disclaimer}
          </p>
        </Card.Content>
      </Card>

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
