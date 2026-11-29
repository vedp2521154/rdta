import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const origin = new URL(process.argv[2] || 'http://localhost:3000');
if (!['localhost','127.0.0.1','[::1]'].includes(origin.hostname) || origin.username || origin.password || origin.pathname !== '/') throw new Error('Use a local application origin');
const results = [];
function redirectDestination(response, html) {
  const header = response.headers.get('location');
  const streamed = html.match(/<meta id="__next-page-redirect"[^>]*content="1;url=([^\"]+)"/i)?.[1];
  const destination = header || streamed;
  return destination ? new URL(destination, origin) : null;
}
function passedRedirect(response, html, pathname, searchPrefix = '') {
  const destination = redirectDestination(response, html);
  return (response.status === 307 || response.status === 308 || (response.status === 200 && Boolean(destination)))
    && destination?.origin === origin.origin
    && destination.pathname === pathname
    && destination.search.startsWith(searchPrefix);
}
for (const route of ['/', '/about', '/contact', '/privacy', '/clubs', '/events', '/notices', '/achievements', '/gallery', '/admin/login', '/admin/recovery', '/admin/mfa', '/member/sign-in']) {
  const expectsRedirect = route === '/admin/recovery' || route === '/admin/mfa' || route === '/member/sign-in';
  const response = await fetch(new URL(route,origin), { redirect: expectsRedirect ? 'manual' : 'follow' }); const html = await response.text();
  const routePassed = expectsRedirect
    ? (route === '/member/sign-in' ? passedRedirect(response, html, '/') : passedRedirect(response, html, '/admin/login'))
    : response.status === 200 && !html.includes('Synthetic local fact owner') && !html.includes('workflow-test-event');
  results.push({ route, status: response.status, passed: routePassed });
  const expectedBackLabel = route === '/' ? null : route === '/admin/login' ? 'Back to website' : route === '/admin/recovery' || route === '/admin/mfa' || route === '/member/sign-in' ? null : 'Back to home';
  if (expectedBackLabel) results.push({ route: `${route} back navigation`, status: response.status, passed: response.status === 200 && html.includes(expectedBackLabel) });
  if (route === '/admin/recovery' || route === '/admin/mfa') {
    results.push({ route: `${route} sends users to staff sign in`, status: response.status, passed: passedRedirect(response, html, '/admin/login') });
  }
  if (route === '/member/sign-in') {
    results.push({ route: `${route} retires visitor sign in`, status: response.status, passed: passedRedirect(response, html, '/') });
  }
}
for (const route of ['/clubs/milestone-8-not-published','/events/milestone-8-not-published','/notices/milestone-8-not-published','/events/milestone-8-not-published/register']) {
  const response = await fetch(new URL(route,origin));
  const html = await response.text();
  const markup = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  // Next.js may stream a not-found page after a Suspense fallback has sent
  // headers. Require the framework's 404 digest because the Flight payload
  // can contain the fallback heading even on a successful detail page.
  const streamedNotFound = response.status === 200
    && /<meta name="robots"[^>]*content="noindex"/.test(markup)
    && html.includes('NEXT_HTTP_ERROR_FALLBACK;404');
  results.push({ route, status:response.status, passed:response.status===404 || streamedNotFound });
}
for (const route of ['/admin','/admin/clubs','/admin/content','/admin/events/new','/admin/notices/new','/admin/achievements/new','/admin/media','/admin/media/review','/admin/media/11111111-1111-4111-8111-111111111111/preview','/admin/settings','/admin/localities','/admin/staff']) {
  const response = await fetch(new URL(route,origin),{redirect:'manual'}); const html = await response.text();
  const privateCache = Boolean(response.headers.get('cache-control')?.includes('no-store'));
  const invalidPrivatePreview = route.includes('/admin/media/11111111-1111-4111-8111-111111111111/preview') && response.status === 404;
  results.push({ route, status:response.status, privateCache, passed:(invalidPrivatePreview || passedRedirect(response, html, '/admin/login')) && privateCache });
}
for (const variant of ['medium', 'original']) {
  const route = `/media/11111111-1111-4111-8111-111111111111/${variant}`;
  const response = await fetch(new URL(route,origin),{redirect:'manual'});
  await response.arrayBuffer();
  const privateCache = Boolean(response.headers.get('cache-control')?.includes('no-store'));
  results.push({ route, status:response.status, privateCache, passed:response.status===404 && privateCache });
}
{
  const route = '/member';
  const response = await fetch(new URL(route,origin),{redirect:'manual'}); const html = await response.text();
  results.push({ route, status:response.status, passed:passedRedirect(response, html, '/') });
}
{
  const route = '/images/taekwondo-equipment-illustration.webp';
  const response = await fetch(new URL(route,origin)); const bytes=await response.arrayBuffer();
  results.push({route,status:response.status,passed:response.status===200 && response.headers.get('content-type')?.startsWith('image/')===true && bytes.byteLength>0});
}
for (const route of ['/images/rdta-logo.jpg', '/icon.jpg', '/apple-icon.jpg']) {
  const response = await fetch(new URL(route, origin));
  const contentType = response.headers.get('content-type');
  await response.arrayBuffer();
  results.push({ route, status: response.status, passed: response.status === 404 && !contentType?.startsWith('image/') });
}
const sitemap=await fetch(new URL('/sitemap.xml',origin)); const xml=await sitemap.text();
results.push({route:'/sitemap.xml',status:sitemap.status,passed:sitemap.status===200 && !/<loc>[^<]*\/admin/.test(xml) && !xml.includes('workflow-test')});
const robots=await fetch(new URL('/robots.txt',origin)); const robotsText=await robots.text();
const disallowsAll=robotsText.split(/\r?\n/).some(line=>line.trim()==='Disallow: /');
results.push({route:'/robots.txt',status:robots.status,passed:robots.status===200 && disallowsAll && !robotsText.includes('Sitemap:')});
const homepage=await fetch(new URL('/',origin));
const homepageHtml=await homepage.text();
const headersPassed=homepage.headers.get('x-content-type-options')==='nosniff' && homepage.headers.get('x-frame-options')==='DENY' && homepage.headers.get('referrer-policy')==='no-referrer' && Boolean(homepage.headers.get('permissions-policy')) && !homepage.headers.has('x-powered-by');
const indexingOff=/<meta name="robots"[^>]*content="noindex, follow"/.test(homepageHtml);
results.push({route:'security and indexing defaults',status:homepage.status,passed:homepage.status===200 && headersPassed && indexingOff});
const date = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const reportPath = resolve(process.env.RDTA_ROUTE_CHECK_REPORT || `docs/verification/HTTP_${date}.json`);
mkdirSync(dirname(reportPath), { recursive: true });
writeFileSync(reportPath,JSON.stringify({date,productionBuild:true,port:origin.port,results},null,2)+'\n');
for (const result of results) console.log(`${result.passed?'PASS':'FAIL'} ${result.route} (${result.status})`);
process.exitCode=results.every(result=>result.passed)?0:1;
