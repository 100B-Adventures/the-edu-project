import { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { SITE_CONFIG } from '@/config/site';
import { repository } from '@/entities/consultation-lead';
import { ConsultCaseArticle } from '@/features/consult/components/consult-case-article';
import { Footer } from '@/layout/footer';

type PageProps = {
  params: Promise<{ id: string }>;
};

// /consult/:id — 공개 동의를 받은 익명 사례 1건 상세.
// consultation_case는 편집자가 새로 쓴 익명화 본문만 갖고, 원문
// (consultation_lead.message)을 참조하지 않는다(api-contract §4.3).
export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) return { title: SITE_CONFIG.name };

  try {
    const detail = await repository.getCaseDetail(numericId);
    return {
      title: `${detail.question} | ${SITE_CONFIG.name} 상담 사례`,
      description: detail.summary,
    };
  } catch {
    return { title: SITE_CONFIG.name };
  }
}

export default async function ConsultCaseDetailPage({ params }: PageProps) {
  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isFinite(numericId)) notFound();

  try {
    const detail = await repository.getCaseDetail(numericId);
    // 다른 고민과 답은 덤이다. 못 불러와도 글은 보인다.
    const others = await repository
      .getCaseList({ page: 0, size: 5 })
      .then((list) =>
        list.content.filter((c) => c.caseId !== numericId).slice(0, 4)
      )
      .catch(() => []);
    return (
      <>
        <ConsultCaseArticle
          detail={detail}
          others={others}
        />
        <Footer />
      </>
    );
  } catch {
    notFound();
  }
}
