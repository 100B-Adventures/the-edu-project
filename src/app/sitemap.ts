import type { MetadataRoute } from 'next';

import { SITE_CONFIG } from '@/config/site';
import { SHELL_CAPABILITIES } from '@/features/app-shell/model/shell-capabilities';
import { PUBLIC } from '@/shared/constants';
import { serverEnv } from '@/shared/constants/api';
import { isMvpHShellEnabled } from '@/shared/lib/mvp-h-slice';

export const dynamic = 'force-dynamic';

type SitemapIdsResponse = { data: number[] };
type SitemapColumnsResponse = { data: { id: number; modDate: string }[] };

async function fetchJson<T>(path: string): Promise<T> {
  // API 가 죽었거나 연결이 안 돼도 고정 주소만으로 200 을 낸다.
  try {
    const res = await fetch(`${serverEnv.backendApiUrl}${path}`, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return { data: [] } as T;
    return await res.json();
  } catch {
    return { data: [] } as T;
  }
}

// 비회원에게 200 으로 열리는 공개 화면. 셸이 꺼진 환경에서 404 인 화면은 뺀다.
const publicPaths = (): string[] => [
  '/list/teachers',
  '/list/study-rooms',
  PUBLIC.TEACHERS.DETAIL,
  '/courses',
  '/challenges',
  '/community/column',
  '/board',
  '/consult',
  '/about',
  '/updates',
  ...(isMvpHShellEnabled()
    ? ['/program', '/community', '/level', ...ebookPaths()]
    : []),
];

const ebookPaths = () => (SHELL_CAPABILITIES.ebookLibrary ? ['/ebook'] : []);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // 스터디룸 미리보기(/study-room-preview/{id}/{teacherId})는 서버가 id 만 줘 주소를 만들 수 없어 뺐다(전부 404 였다).
  const [profiles, columns] = await Promise.all([
    fetchJson<SitemapIdsResponse>('/public/sitemap/profiles'),
    fetchJson<SitemapColumnsResponse>('/public/sitemap/columns'),
  ]);

  return [
    {
      url: SITE_CONFIG.url,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${SITE_CONFIG.url}/welcome`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.9,
    },
    ...publicPaths().map((path) => ({
      url: `${SITE_CONFIG.url}${path}`,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    ...profiles.data.map((id) => ({
      url: `${SITE_CONFIG.url}/profile/teacher/${id}`,
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    })),
    ...columns.data.map(({ id, modDate }) => ({
      url: `${SITE_CONFIG.url}/community/column/${id}`,
      lastModified: new Date(modDate),
      changeFrequency: 'weekly' as const,
      priority: 0.9,
    })),
  ];
}
