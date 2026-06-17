import type { MetadataRoute } from 'next';

const SITE_URL = 'https://app.sritirumalahousing.co.in';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: ['/api/', '/dashboard', '/leads', '/admin'] },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
