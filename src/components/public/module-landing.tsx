import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import type { getPublicGallery } from "@/lib/data/public/public-content";
import { Breadcrumb, CollectionView, PageMain } from "@/components/public/public-page";
import { rdtaPhotoArchive } from "@/lib/content/rdta-photo-archive";

type ModuleCopy = {
  current: string;
  eyebrow: string;
  title: string;
  description: string;
  emptyTitle: string;
  emptyCopy: string;
  sources?: { title: string; description?: string; links: { label: string; href: string; internal?: boolean }[] }[];
};

export function ModuleLanding({
  gallery,
  copy,
  page = 1,
  afterGallery,
}: {
  gallery: Awaited<ReturnType<typeof getPublicGallery>>;
  copy: ModuleCopy;
  page?: number;
  afterGallery?: ReactNode;
}) {
  const publishedCount = gallery.status === "available" ? gallery.items.length : "—";

  return (
    <PageMain wide>
      <Breadcrumb current={copy.current} />
      <header aria-labelledby="gallery-title" className="gallery-hero">
        <div className="gallery-hero__copy">
          <p className="eyebrow">{copy.eyebrow} <span aria-hidden="true">/</span> The photo archive</p>
          <h1 id="gallery-title">Discipline in every move. Courage in every round.</h1>
          <p className="gallery-hero__description">{copy.description}</p>
          <div className="gallery-hero__actions">
            <Link className="button-primary" href="#gallery-photos">Browse recent photos <span aria-hidden="true">↓</span></Link>
            <Link className="button-secondary" href="#gallery-archive">Explore the archive</Link>
          </div>
          <dl className="gallery-hero__stats">
            <div><dt>Recently published</dt><dd>{publishedCount}</dd></div>
            <div><dt>Archive moments</dt><dd>{rdtaPhotoArchive.length}</dd></div>
          </dl>
        </div>
        <figure className="gallery-hero__image">
          <Image
            alt="Two taekwondo athletes in red and blue protective gear exchange kicks at a competition in Ranchi."
            fill
            priority
            sizes="(max-width: 760px) 100vw, 46vw"
            src="/images/rdta/hero/ns-games-kick-exchange.webp"
          />
          <figcaption><span>Ranchi · Jharkhand</span><strong>Focus. Skill. Respect.</strong></figcaption>
        </figure>
        <span aria-hidden="true" className="gallery-hero__seal">RDTA</span>
      </header>
      <section aria-labelledby="gallery-photos-title" className="gallery-published" id="gallery-photos">
        <div className="gallery-section-heading">
          <div>
            <p className="eyebrow">Fresh from the association</p>
            <h2 id="gallery-photos-title">Recently published</h2>
            <p>Official photographs from RDTA events, training and community moments.</p>
          </div>
          <span className="gallery-section-count"><strong>{publishedCount}</strong><span>photos on this page</span></span>
        </div>
        <div className="module-content gallery-module-content">
          <CollectionView result={gallery} collection="gallery" emptyTitle={copy.emptyTitle} emptyCopy={copy.emptyCopy} />
          {(page > 1 || gallery.hasNext) && (
            <nav aria-label="Gallery pages" className="activity-pagination">
              {page > 1 && <Link href={page === 2 ? "/gallery" : `/gallery?page=${page - 1}`}>Previous</Link>}
              {gallery.hasNext && <Link href={`/gallery?page=${page + 1}`}>Next</Link>}
            </nav>
          )}
        </div>
      </section>
      {afterGallery}
      {copy.sources?.map((source, index) => (
        <section key={source.title} aria-labelledby={`module-source-${index}`} className="module-next-step module-next-step--gallery">
          <div>
            <h2 id={`module-source-${index}`}>{source.title}</h2>
            {source.description && <p>{source.description}</p>}
          </div>
          <div className="module-next-step__links">
            {source.links.map((link) => link.internal ? (
              <Link className="text-link" href={link.href} key={link.href}>
                {link.label}<span aria-hidden="true"> →</span>
              </Link>
            ) : (
              <a className="text-link" href={link.href} key={link.href} rel="noopener noreferrer" target="_blank">
                {link.label}<span aria-hidden="true"> ↗</span><span className="sr-only"> (opens in a new tab)</span>
              </a>
            ))}
          </div>
        </section>
      ))}
      <section className="module-next-step module-next-step--gallery-cta">
        <div><h2>Find local training</h2></div>
        <div className="module-next-step__links"><Link className="text-link" href="/clubs">Find a club <span aria-hidden="true">→</span></Link><Link className="text-link" href="/contact">Contact <span aria-hidden="true">→</span></Link></div>
      </section>
    </PageMain>
  );
}
