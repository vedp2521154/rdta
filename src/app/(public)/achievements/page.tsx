import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb, PageIntro, PageMain } from "@/components/public/public-page";
import { getPublicAchievementPage } from "@/lib/data/public/achievements";
import { formatAssociationDate } from "@/lib/data/public/collection-state";
import { getAchievementPressCoverage } from "@/lib/content/achievement-press-coverage";
import { AchievementPressCoverage } from "@/components/public/achievement-press-coverage";
import { publicMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = publicMetadata("/achievements", "Ranchi Taekwondo Results", "Browse approved Ranchi taekwondo results and achievements published by RDTA.");
export const dynamic = "force-dynamic";

export default async function AchievementsPage({ searchParams }: { searchParams: Promise<{ page?: string; category?: string; q?: string; year?: string }> }) {
  const params = await searchParams;
  const pageNumber = /^\d+$/.test(params.page ?? "") ? Number(params.page) : 1;
  const category = typeof params.category === "string" ? params.category.slice(0, 120) : "";
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const requestedYear = /^\d{4}$/.test(params.year ?? "") ? Number(params.year) : undefined;
  const year = requestedYear && requestedYear >= 1900 && requestedYear <= 2200 ? requestedYear : undefined;
  const result = await getPublicAchievementPage(pageNumber, category, search, year);
  if (result.status === "available" && result.totalCount > 0 && pageNumber > Math.ceil(result.totalCount / result.pageSize)) notFound();
  const filteredParams = { ...(category ? { category } : {}), ...(search ? { q: search } : {}), ...(year ? { year: String(year) } : {}) };
  const categoryIndependentParams = { ...(search ? { q: search } : {}), ...(year ? { year: String(year) } : {}) };
  const pageHref = (page: number) => `/achievements?${new URLSearchParams({ ...filteredParams, page: String(page) }).toString()}`;
  return <PageMain>
    <Breadcrumb current="Achievements" />
    <PageIntro eyebrow="Results · Verified information" title="Achievements" description="Association, team and individual results are shared only after their details and any required permissions are approved." />
    {result.status === "unavailable" ? <p className="editorial-empty" role="status">Published results are temporarily unavailable. Please try again later.</p> : result.totalCount === 0 && !search && !year && !category ? <section className="editorial-empty"><h2>No results are published yet</h2><p>Verified results and approved event details will appear here after review.</p></section> : <>
      <form action="/achievements" className="achievement-filters" method="get">
        {category && <input name="category" type="hidden" value={category} />}
        <label className="achievement-filter-label">Search achievements<input autoComplete="off" defaultValue={search} maxLength={100} name="q" placeholder="Athlete, team or event" type="search" /></label>
        <label className="achievement-filter-label">Year<select defaultValue={year ? String(year) : ""} name="year"><option value="">All years</option>{result.years.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
        <button className="button-secondary" type="submit">Apply filters</button>
        {(search || year) && <Link className="achievement-filter-clear" href={`/achievements${category ? `?category=${encodeURIComponent(category)}` : ""}`}>Clear filters</Link>}
      </form>
      <div className="achievement-toolbar"><p>{result.totalCount} matching published {result.totalCount === 1 ? "result" : "results"}</p>{result.categories.length > 1 && <nav aria-label="Achievement categories" className="achievement-categories"><Link aria-current={!category ? "page" : undefined} href={`/achievements${new URLSearchParams(categoryIndependentParams).size ? `?${new URLSearchParams(categoryIndependentParams)}` : ""}`}>All</Link>{result.categories.map((item) => <Link aria-current={category === item ? "page" : undefined} href={`/achievements?${new URLSearchParams({ ...categoryIndependentParams, category: item }).toString()}`} key={item}>{item}</Link>)}</nav>}</div>
      {result.totalCount === 0 ? <section className="editorial-empty"><h2>No achievements match these filters</h2><p>Try another name, event or year.</p></section> : <ul className="achievement-grid">{result.items.map((item) => <li className="achievement-card" key={item.id}><p className="eyebrow">{item.category}</p><h2><Link href={`/achievements/${encodeURIComponent(item.slug)}`}>{item.title}</Link></h2><p className="achievement-result">{item.result}</p><p>{item.subject_type === "individual" ? item.approved_subject_name : item.subject_type === "team" ? "Team result" : "Association result"} · {item.event_name}</p><p className="achievement-date">{item.date_precision === "year_only" ? item.event_year : formatAssociationDate(item.event_date)}</p><AchievementPressCoverage compact items={getAchievementPressCoverage(item.slug)} /></li>)}</ul>}
      {Math.ceil(result.totalCount / result.pageSize) > 1 && <nav aria-label="Achievement pages" className="admin-pagination">{pageNumber > 1 && <Link href={pageHref(pageNumber - 1)}>Previous</Link>}<span>Page {pageNumber} of {Math.ceil(result.totalCount / result.pageSize)}</span>{pageNumber < Math.ceil(result.totalCount / result.pageSize) && <Link href={pageHref(pageNumber + 1)}>Next</Link>}</nav>}
    </>}
  </PageMain>;
}
