import { publicSitemap, readPublic, site } from '../src/pages-search.mjs';

export async function onRequest({request, next}) {
  if (!['GET','HEAD'].includes(request.method)) return next();
  const headers = new Headers({'Cache-Control':'no-store','Content-Type':'application/xml; charset=utf-8'});
  if (new URL(request.url).origin !== site) headers.set('X-Robots-Tag','noindex');
  try {
    const result = await readPublic('/sitemap.xml');
    if (result.ok && result.headers.get('Content-Type')?.startsWith('application/xml')) {
      const xml = publicSitemap(await result.text());
      return new Response(request.method === 'HEAD' ? null : xml, {headers});
    }
  } catch { /* An outage must not replace the sitemap with a single homepage. */ }
  return new Response(null,{status:503,headers:{'Retry-After':'60','Cache-Control':'no-store'}});
}
