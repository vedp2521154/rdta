import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb, PageMain } from "@/components/public/public-page";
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
  return <PageMain wide>
    <Breadcrumb current="Achievements" />
    <header className="achievement-hero">
      <div className="achievement-hero__copy">
        <p className="eyebrow">Ranchi District Taekwondo Association <span aria-hidden="true">/</span> Recognised results</p>
        <h1>Dedication that earns its place in history.</h1>
        <p>Discover the published results and milestones of Ranchi’s taekwondo athletes, teams and association. Each record is reviewed before it appears here.</p>
      </div>
      <aside aria-label="Published achievements" className="achievement-hero__summary">
        <span aria-hidden="true" className="achievement-hero__medal"><svg fill="none" viewBox="0 0 48 48"><circle cx="24" cy="19" r="10" /><path d="m17 27-3 17 10-5 10 5-3-17M24 13l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6L24 13Z" /></svg></span>
        <p>{search || year || category ? "Matching results" : "Published achievements"}</p>
        <strong>{result.status === "available" ? String(result.totalCount).padStart(2, "0") : "—"}</strong>
        <span>Reviewed association records</span>
      </aside>
    </header>
    {result.status === "unavailable" ? <p className="editorial-empty" role="status">Published results are temporarily unavailable. Please try again later.</p> : result.totalCount === 0 && !search && !year && !category ? <section className="editorial-empty"><h2>No results are published yet</h2><p>Verified results and approved event details will appear here after review.</p></section> : <>
      <form action="/achievements" className="achievement-filters" method="get">
        {category && <input name="category" type="hidden" value={category} />}
        <label className="achievement-filter-label">Search achievements<input autoComplete="off" defaultValue={search} maxLength={100} name="q" placeholder="Athlete, team or event" type="search" /></label>
        <label className="achievement-filter-label">Year<select defaultValue={year ? String(year) : ""} name="year"><option value="">All years</option>{result.years.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
        <button className="button-secondary" type="submit">Apply filters</button>
        {(search || year) && <Link className="achievement-filter-clear" href={`/achievements${category ? `?category=${encodeURIComponent(category)}` : ""}`}>Clear filters</Link>}
      </form>
      <div className="achievement-toolbar"><p>{result.totalCount} matching published {result.totalCount === 1 ? "result" : "results"}</p>{result.categories.length > 1 && <nav aria-label="Achievement categories" className="achievement-categories"><Link aria-current={!category ? "page" : undefined} href={`/achievements${new URLSearchParams(categoryIndependentParams).size ? `?${new URLSearchParams(categoryIndependentParams)}` : ""}`}>All</Link>{result.categories.map((item) => <Link aria-current={category === item ? "page" : undefined} href={`/achievements?${new URLSearchParams({ ...categoryIndependentParams, category: item }).toString()}`} key={item}>{item}</Link>)}</nav>}</div>
      {result.totalCount === 0 ? <section className="editorial-empty"><h2>No achievements match these filters</h2><p>Try another name, event or year.</p></section> : <ul className="achievement-grid">{result.items.map((item) => {
        const subjectLabel = item.subject_type === "individual" ? "Athlete" : item.subject_type === "team" ? "Team" : "Association";
        const subject = item.subject_type === "individual" ? item.approved_subject_name || "Individual result" : item.subject_type === "team" ? "Team result" : "RDTA";
        const date = item.date_precision === "year_only" ? String(item.event_year ?? "Date to be confirmed") : formatAssociationDate(item.event_date);
        return <li className="achievement-card" key={item.id}>
          <div className="achievement-card__topline"><p className="eyebrow">{item.category}</p><span className={`achievement-card__type achievement-card__type--${item.subject_type}`}>{subjectLabel}</span></div>
          <h2><Link href={`/achievements/${encodeURIComponent(item.slug)}`}>{item.title}</Link></h2>
          <div className="achievement-card__result"><span>Achievement</span><p className="achievement-result">{item.result}</p></div>
          <dl className="achievement-card__facts"><div><dt>{subjectLabel}</dt><dd>{subject}</dd></div><div><dt>Event</dt><dd>{item.event_name}</dd></div><div><dt>Date</dt><dd>{date}</dd></div></dl>
          <AchievementPressCoverage compact items={getAchievementPressCoverage(item.slug)} />
          <Link className="achievement-card__link" href={`/achievements/${encodeURIComponent(item.slug)}`}>View achievement <span aria-hidden="true">↗</span></Link>
        </li>;
      })}</ul>}
      {Math.ceil(result.totalCount / result.pageSize) > 1 && <nav aria-label="Achievement pages" className="admin-pagination">{pageNumber > 1 && <Link href={pageHref(pageNumber - 1)}>Previous</Link>}<span>Page {pageNumber} of {Math.ceil(result.totalCount / result.pageSize)}</span>{pageNumber < Math.ceil(result.totalCount / result.pageSize) && <Link href={pageHref(pageNumber + 1)}>Next</Link>}</nav>}
    </>}
  </PageMain>;
}
