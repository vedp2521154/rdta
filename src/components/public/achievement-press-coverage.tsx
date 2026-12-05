import Image from "next/image";
import type { AchievementPressCoverageItem } from "@/lib/content/achievement-press-coverage";

function CoverageCard({ item, compact }: { item: AchievementPressCoverageItem; compact: boolean }) {
  return <a className={`achievement-press-card${compact ? " achievement-press-card--compact" : ""}`} href={item.href} rel="noopener noreferrer" target="_blank">
    <div className="achievement-press-card__image">
      <Image alt={item.imageAlt} height={720} src={item.image} unoptimized width={1200} />
    </div>
    <div className="achievement-press-card__copy">
      <p className="eyebrow">Published by {item.publisher}</p>
      <h3>{item.headline}</h3>
      <span>Read the original report <span aria-hidden="true">↗</span></span>
      <span className="sr-only"> (opens in a new tab)</span>
    </div>
  </a>;
}

export function AchievementPressCoverage({ items, compact = false }: { items: AchievementPressCoverageItem[]; compact?: boolean }) {
  if (items.length === 0) return null;
  if (compact) return <div className="achievement-press-coverage achievement-press-coverage--compact">{items.map((item) => <CoverageCard compact item={item} key={item.href} />)}</div>;

  return <section aria-labelledby="achievement-press-title" className="achievement-press-coverage">
    <p className="eyebrow">Independent coverage</p>
    <h2 id="achievement-press-title">In the news</h2>
    <div className="achievement-press-coverage__grid">{items.map((item) => <CoverageCard item={item} key={item.href} compact={false} />)}</div>
  </section>;
}
