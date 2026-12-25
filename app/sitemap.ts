import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';
import { guides } from '@/lib/guides';
export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/demo', '/guides', '/revenue-growth-calculator', ...guides.map(g => '/guides/' + g.slug), '/privacy']
    .map(path => ({ url: SITE_URL + path }));
}
