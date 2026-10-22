import { mkdirSync, writeFileSync } from 'node:fs';

const origin = new URL(process.argv[2] || 'http://localhost:3000');
if (!['localhost','127.0.0.1','[::1]'].includes(origin.hostname) || origin.username || origin.password || origin.pathname !== '/') throw new Error('Use a local application origin');
const results = [];
for (const route of ['/', '/about', '/contact', '/privacy', '/clubs', '/events', '/notices', '/achievements', '/gallery', '/admin/login', '/admin/recovery']) {
  const response = await fetch(new URL(route,origin)); const html = await response.text();
  results.push({ route, status: response.status, passed: response.status === 200 && !html.includes('Synthetic local fact owner') && !html.includes('workflow-test-event') });
}
for (const route of ['/clubs/milestone-8-not-published','/events/milestone-8-not-published','/notices/milestone-8-not-published','/events/milestone-8-not-published/register']) {
  const response = await fetch(new URL(route,origin)); await response.text();
  results.push({ route, status:response.status, passed:response.status===404 });
}
for (const route of ['/admin','/admin/clubs','/admin/content','/admin/events/new','/admin/notices/new','/admin/settings','/admin/localities','/admin/staff']) {
  const response = await fetch(new URL(route,origin),{redirect:'manual'}); await response.text();
  const privateCache = Boolean(response.headers.get('cache-control')?.includes('no-store'));
  results.push({ route, status:response.status, privateCache, passed:response.status===307 && response.headers.get('location')==='/admin/login' && privateCache });
}
for (const route of ['/images/rdta-logo.jpg','/images/taekwondo-gear.webp','/icon.jpg','/apple-icon.jpg']) {
  const response = await fetch(new URL(route,origin)); const bytes=await response.arrayBuffer();
  results.push({route,status:response.status,passed:response.status===200 && response.headers.get('content-type')?.startsWith('image/')===true && bytes.byteLength>0});
}
const sitemap=await fetch(new URL('/sitemap.xml',origin)); const xml=await sitemap.text();
results.push({route:'/sitemap.xml',status:sitemap.status,passed:sitemap.status===200 && !/<loc>[^<]*\/admin/.test(xml) && !xml.includes('workflow-test')});
mkdirSync('docs/verification',{recursive:true});
writeFileSync('docs/verification/HTTP_2026-10-22.json',JSON.stringify({date:'2026-10-22',productionBuild:true,port:origin.port,results},null,2)+'\n');
for (const result of results) console.log(`${result.passed?'PASS':'FAIL'} ${result.route} (${result.status})`);
process.exitCode=results.every(result=>result.passed)?0:1;
