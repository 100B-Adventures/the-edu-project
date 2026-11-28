import { Suspense } from 'react';

import { KeywordMapPage } from '@/features/keyword-map';
import { PageLayout } from '@/layout';

export const metadata = {
  title: '개념 지도 | 내 학습',
  description: '내 노트에서 쌓인 키워드와 함께 쓴 개념을 돌아봅니다.',
};

export default function LearningKeywordMapPage() {
  return (
    <div className="bg-system-background min-h-screen w-full">
      <PageLayout width="content">
        <Suspense
          fallback={
            <div
              className="border-line-line1 rounded-card min-h-empty border bg-white"
              aria-label="키워드 지도 준비 중"
            />
          }
        >
          <KeywordMapPage />
        </Suspense>
      </PageLayout>
    </div>
  );
}
