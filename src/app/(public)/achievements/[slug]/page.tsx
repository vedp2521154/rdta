import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumb, PageIntro, PageMain } from "@/components/public/public-page";
import { PublishedPhotoFigure } from "@/components/public/published-photo";
import { getPublicAchievement } from "@/lib/data/public/achievements";
import { formatAssociationDate } from "@/lib/data/public/collection-state";
import { getPublishedPhoto } from "@/lib/data/public/media";
import { publicMetadata } from "@/lib/seo/metadata";
import { getAchievementPressCoverage } from "@/lib/content/achievement-press-coverage";
import { AchievementPressCoverage } from "@/components/public/achievement-press-coverage";

export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const result = await getPublicAchievement(slug);
  if (result.status !== "found") return { title: "Achievement", robots: { index: false, follow: true } };
  const { item } = result;
  return publicMetadata(`/achievements/${encodeURIComponent(item.slug)}`, item.title, `${item.result} · ${item.event_name}`);
}

export default async function AchievementDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const result = await getPublicAchievement(slug);
  if (result.status !== "found") {
    if (result.status === "missing") notFound();
    return <PageMain><Breadcrumb current="Achievement unavailable" /><PageIntro eyebrow="Results" title="Achievement temporarily unavailable" description="The published record could not be loaded. Please try again later." /><Link className="text-link" href="/achievements">Return to achievements</Link></PageMain>;
  }
  const { item } = result;
  const date = item.date_precision === "year_only" ? String(item.event_year) : formatAssociationDate(item.event_date);
  const photo = await getPublishedPhoto(item.media_id, { category: "achievement" });
  return <PageMain>
    <Breadcrumb current={item.title} />
    <article className="achievement-detail">
      <p className="eyebrow">{item.category} · {item.subject_type === "individual" ? "Individual result" : item.subject_type === "team" ? "Team result" : "Association result"}</p>
      <h1>{item.title}</h1>
      <p className="achievement-result">{item.result}</p>
      <dl className="achievement-facts">
        {item.subject_type === "individual" && item.approved_subject_name && <div><dt>Approved public name</dt><dd>{item.approved_subject_name}</dd></div>}
        <div><dt>Competition</dt><dd>{item.event_name}</dd></div>
        <div><dt>Date</dt><dd>{date}</dd></div>
        {item.venue && <div><dt>Venue</dt><dd>{item.venue}</dd></div>}
        <div><dt>Category</dt><dd>{item.category}</dd></div>
      </dl>
      {photo && <PublishedPhotoFigure photo={photo} />}
      <AchievementPressCoverage items={getAchievementPressCoverage(item.slug)} />
      {item.description && <section><h2>About this result</h2><p className="prose-copy">{item.description}</p></section>}
    </article>
    <Link className="text-link" href="/achievements">← All achievements</Link>
  </PageMain>;
}
