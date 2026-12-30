import { SITE_CONFIG } from '@/config/site';

// 홈의 Organization·WebSite 구조화 데이터(GEO-08). 소유가 확인된 채널 주소가 없어 sameAs 는 넣지 않는다.
const ORGANIZATION_ID = `${SITE_CONFIG.url}/#organization`;

export const HOME_JSON_LD = [
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: SITE_CONFIG.name,
    alternateName: SITE_CONFIG.alternateName,
    url: SITE_CONFIG.url,
    logo: `${SITE_CONFIG.url}/icons/icon-512.png`,
    description: SITE_CONFIG.description,
  },
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE_CONFIG.name,
    alternateName: SITE_CONFIG.alternateName,
    url: SITE_CONFIG.url,
    inLanguage: 'ko-KR',
    publisher: { '@id': ORGANIZATION_ID },
  },
] as const;

export function StructuredData() {
  return HOME_JSON_LD.map((data) => (
    <script
      key={data['@type']}
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, '\\u003c'),
      }}
    />
  ));
}
