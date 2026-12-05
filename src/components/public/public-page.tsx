import { Children } from "react";
import Image from "next/image";
import Link from "next/link";
import { BackLink } from "@/components/ui/back-link";
import { PublicReveal } from "@/components/public/public-reveal";
import type { CollectionResult, PublicSummary } from "@/lib/data/public/public-content";

const COLLECTION_LABELS: Record<string, { title: string; href: string }> = {
  clubs: { title: "Find a club", href: "/clubs" },
  events: { title: "Events", href: "/events" },
  notices: { title: "Notices", href: "/notices" },
  achievements: { title: "Achievements", href: "/achievements" },
  gallery: { title: "Gallery", href: "/gallery" },
};

export function Breadcrumb({ current }: { current: string }) {
  return (
    <nav aria-label="Breadcrumb" className="breadcrumb">
      <ol>
        <li><BackLink href="/">Back to home</BackLink></li>
        <li aria-current="page">{current}</li>
      </ol>
    </nav>
  );
}

export function PageIntro({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <header className="page-intro">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      <p className="page-intro__description">{description}</p>
    </header>
  );
}

export function ContentState({
  kind,
  title,
  children,
  headingLevel = 2,
}: {
  kind: "empty" | "unavailable" | "pending";
  title: string;
  children: React.ReactNode;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <section aria-live="polite" className={`content-state content-state--${kind}`}>
      <span aria-hidden="true" className="content-state__marker" />
      <div>
        <Heading>{title}</Heading>
        <div className="content-state__copy">{children}</div>
      </div>
    </section>
  );
}

export function CollectionView({
  result,
  collection,
  emptyTitle = "Nothing published here yet",
  emptyCopy,
}: {
  result: CollectionResult;
  collection: string;
  emptyTitle?: string;
  emptyCopy: string;
}) {
  if (result.status === "unavailable") {
    return (
      <ContentState kind="unavailable" title="Information isn't available right now">
        <p>Please try again shortly. If you need help finding a training location, use the contact page.</p>
        <Link className="text-link" href="/contact">Contact the association <span aria-hidden="true">→</span></Link>
      </ContentState>
    );
  }

  if (result.items.length === 0) {
    return (
      <ContentState kind="empty" title={emptyTitle}>
        <p>{emptyCopy}</p>
        {collection !== "clubs" ? <Link className="text-link" href="/clubs">Explore club information <span aria-hidden="true">→</span></Link> : null}
      </ContentState>
    );
  }

  if (collection === "gallery") return <GalleryGrid items={result.items} />;

  return <SummaryList items={result.items} />;
}

function GalleryGrid({ items }: { items: PublicSummary[] }) {
  return (
    <ul className="gallery-grid">
      {items.map((item) => {
        return (
          <li className="gallery-card" key={item.key}>
            {item.photo ? (
              <figure className="gallery-card__figure">
                <Image alt={item.photo.alt} height={640} src={item.photo.src} unoptimized width={960} />
                {item.detail ? <figcaption>{item.detail}</figcaption> : null}
              </figure>
            ) : null}
            <div className="gallery-card__content">
              <div className="gallery-card__title-line">
                <h2>{item.href ? <Link href={item.href}>{item.title}</Link> : item.title}</h2>
                {item.isSample ? <span className="sample-label">Local sample</span> : null}
              </div>
              {!item.photo && item.detail ? <p>{item.detail}</p> : null}
              {item.meta ? <p className="gallery-card__meta">{item.meta}</p> : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function SummaryList({ items, headingLevel = 2 }: { items: PublicSummary[]; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <ul className="summary-list">
      {items.map((item) => (
        <li className="summary-item" key={item.key}>
          <div className="summary-item__body">
            <div className="summary-item__title-line">
              <Heading>{item.href ? <Link href={item.href}>{item.title}</Link> : item.title}</Heading>
              {item.isSample ? <span className="sample-label">Local sample</span> : null}
            </div>
            {item.photo ? <Image alt={item.photo.alt} className="summary-item__photo" height={640} src={item.photo.src} unoptimized width={960} /> : null}
            {item.detail ? <p>{item.detail}</p> : null}
            {item.meta ? <p className="summary-item__meta">{item.meta}</p> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function PageSection({
  number,
  label,
  title,
  children,
  className = "",
}: {
  number?: string;
  label?: string;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`page-section ${className}`}>
      <div className="page-section__heading">
        {number ? <span aria-hidden="true" className="section-number">{number}</span> : null}
        <div>{label ? <p className="eyebrow">{label}</p> : null}<h2>{title}</h2></div>
      </div>
      <div className="page-section__content">{children}</div>
    </section>
  );
}

export function CollectionLink({ collection }: { collection: keyof typeof COLLECTION_LABELS }) {
  const { title, href } = COLLECTION_LABELS[collection];
  return <Link className="text-link" href={href}>{title} <span aria-hidden="true">→</span></Link>;
}

export function PageMain({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  const pageChildren = Children.toArray(children);

  return (
    <div className={`page-container${wide ? " page-container--wide" : ""}`} data-motion="public">
      {pageChildren.map((child, index) => (
        <PublicReveal key={index}>{child}</PublicReveal>
      ))}
    </div>
  );
}
