import { Metadata } from 'next';

import { SITE_CONFIG } from '@/config/site';

export const homeMetadata: Metadata = {
  title: `${SITE_CONFIG.name} | ${SITE_CONFIG.alternateName}`,
  description: SITE_CONFIG.description,
  keywords: [SITE_CONFIG.name, SITE_CONFIG.alternateName, '수학 혼공'],
  alternates: { canonical: `${SITE_CONFIG.url}/welcome` },

  // 공통 (카카오톡 / 페이스북 / 디스코드 / 슬랙)
  openGraph: {
    locale: 'ko_KR',
    title: `${SITE_CONFIG.name} | ${SITE_CONFIG.alternateName}`,
    description: SITE_CONFIG.description,
    url: `${SITE_CONFIG.url}/welcome`,
    siteName: SITE_CONFIG.name,
    type: 'website',
    images: [
      {
        url: SITE_CONFIG.ogImage,
        width: 1200,
        height: 630,
        alt: `${SITE_CONFIG.name} | ${SITE_CONFIG.alternateName}`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: `${SITE_CONFIG.name} | ${SITE_CONFIG.alternateName}`,
    description: SITE_CONFIG.description,
    images: [SITE_CONFIG.ogImage],
  },
  robots: {
    index: true,
    follow: true,
  },
};
