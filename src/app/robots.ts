import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const host = 'https://hongong.today';

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/'],
        disallow: [
          '/login',
          '/register',
          '/study-rooms',
          '/dashboard',
          '/mypage',
          '/api',
        ],
      },
    ],
    sitemap: [`${host}/sitemap.xml`],
  };
}
