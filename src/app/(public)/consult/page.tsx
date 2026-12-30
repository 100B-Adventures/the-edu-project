import { Metadata } from 'next';

import { SITE_CONFIG } from '@/config/site';
import { ConsultPageBody } from '@/features/consult/components/consult-form';
import { TEACHER } from '@/shared/constants';

// 고민상담 /consult — 비공개 상담 신청 + 먼저 올라온 고민과 답(D-149).
// 읽기(공개 글)는 P 등급만 허용(frd-public-portal-v1 §3.4) —
// 쓰기(ConsultForm)는 읽기 실패와 무관하게 항상 살아있다.
export const metadata: Metadata = {
  title: `${SITE_CONFIG.name} | 고민상담`,
  description: `수학 공부 고민을 비공개로 남기면 ${TEACHER.honorific}이 글로 답해요. 공개에 동의한 답만 이름·학교를 지워 올려요.`,
  alternates: { canonical: `${SITE_CONFIG.url}/consult` },
  robots: { index: true, follow: true },
};

export default function ConsultPage() {
  return (
    <div
      className="min-h-screen w-full bg-white"
      data-odok-accent
    >
      <ConsultPageBody />
    </div>
  );
}
